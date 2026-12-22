// 体验打磨第十九批补充：主题/页面文字对比度（禁动画后统计实际扫描元素）、身份卡伪元素、世界地图海域标注底衬
// 按 WCAG 1.4.3，未激活控件（disabled / aria-disabled）不计入文字对比度；扫描会跳过并统计 skippedDisabled
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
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
  await page.eval(`(function(){
    var st=document.createElement('style');
    st.id='hx-probe19-noanim';
    st.textContent='*,*::before,*::after{animation:none!important;transition:none!important;}';
    document.head.appendChild(st);
    return true;
  })()`);

  const helper = `(function(){
    function parse(c){
      c=(c||'').trim();
      if(c.charAt(0)==='#'){
        var h=c.slice(1);
        if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
        if(h.length>=6)return {r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16),a:1};
        return {r:0,g:0,b:0,a:0};
      }
      if(c==='transparent')return {r:0,g:0,b:0,a:0};
      var m=c.match(/^rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?\\s*\\)$/i);
      if(!m)return {r:0,g:0,b:0,a:0};
      return {r:+m[1],g:+m[2],b:+m[3],a:m[4]===undefined?1:+m[4]};
    }
    function blend(fg,bg){
      var a=fg.a+bg.a*(1-fg.a);
      if(a<=0)return {r:0,g:0,b:0,a:0};
      return {r:(fg.r*fg.a+bg.r*bg.a*(1-fg.a))/a,g:(fg.g*fg.a+bg.g*bg.a*(1-fg.a))/a,b:(fg.b*fg.a+bg.b*bg.a*(1-fg.a))/a,a:a};
    }
    function lum(c){
      function f(x){x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4);}
      return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);
    }
    function ratio(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
    function effBg(el){
      var chain=[],e=el;
      while(e&&e.nodeType===1){chain.push(e);e=e.parentElement;}
      var cur={r:255,g:255,b:255,a:1},img=false;
      for(var i=chain.length-1;i>=0;i--){
        var s=getComputedStyle(chain[i]),c=parse(s.backgroundColor);
        if(c.a>0)cur=blend(c,cur);
        if((chain[i]!==document.body&&chain[i]!==document.documentElement)&&s.backgroundImage&&s.backgroundImage!=='none')img=true;
      }
      return {bg:cur,img:img};
    }
    function opChain(el){
      var o=1,e=el;
      while(e&&e.nodeType===1){o*=parseFloat(getComputedStyle(e).opacity||'1');e=e.parentElement;}
      return o;
    }
    function tagOf(el){
      var s=el.tagName.toLowerCase();
      if(el.id)s+='#'+el.id;
      if(el.className&&typeof el.className==='string')s+='.'+el.className.trim().split(/\\s+/).slice(0,2).join('.');
      return s;
    }
    function pushBad(out,seen,key,item){
      if(!seen[key]){seen[key]=1;out.push(item);}
    }
    function scan(root){
      root=root||document.body;
      var out=[],seen={},n=0,pseudoN=0,imgSkip=0,disN=0,svgN=0;
      var els=root.querySelectorAll('*');
      for(var i=0;i<els.length;i++){
        var el=els[i];
        if(el.closest('svg')){if(el.tagName.toLowerCase()==='text'&&el.textContent.replace(/\\s+/g,'').length)svgN++;continue;}
        if(el.closest('[aria-hidden="true"]'))continue;
        if(el.closest('script,style,noscript,template'))continue;
        if(el.closest('button:disabled,input:disabled,select:disabled,textarea:disabled,[aria-disabled="true"]')){disN++;continue;}
        if(el.getClientRects().length===0)continue;
        var cs=getComputedStyle(el);
        if(cs.visibility==='hidden'||cs.display==='none')continue;
        var rect=el.getBoundingClientRect();
        if(rect.width<1||rect.height<1)continue;
        var op=opChain(el);
        if(op<=0.05)continue;
        var eb=effBg(el);
        if(eb.img){imgSkip++;continue;}
        var bg=eb.bg;
        var tx='';
        for(var j=0;j<el.childNodes.length;j++){var nd=el.childNodes[j];if(nd.nodeType===3)tx+=nd.nodeValue;}
        tx=tx.replace(/\\s+/g,' ').trim();
        if(tx){
          n++;
          var fg=parse(cs.color);fg.a=fg.a*op;
          var cr=ratio(blend(fg,bg),bg);
          var fs=parseFloat(cs.fontSize)||12;
          var fw=parseInt(cs.fontWeight,10)||400;
          var large=fs>=24||(fs>=18.66&&fw>=700);
          var need=large?3:4.5;
          if(cr<need){
            pushBad(out,seen,tagOf(el)+'|'+cs.color+'|'+Math.round(fs)+'|'+Math.round(cr*100),{
              sel:tagOf(el),text:tx.slice(0,24),fg:cs.color,bg:'rgb('+Math.round(bg.r)+','+Math.round(bg.g)+','+Math.round(bg.b)+')',
              cr:Math.round(cr*100)/100,fs:Math.round(fs),op:Math.round(op*100)/100,need:need
            });
          }
        }
        for(var pi=0;pi<2;pi++){
          var pd=pi===0?'::before':'::after';
          var ps;try{ps=getComputedStyle(el,pd);}catch(e){continue;}
          var content=ps.content;
          if(!content||content==='none'||content==='normal'||content==='""'||content==="''")continue;
          var ptxt=content.replace(/^["']|["']$/g,'').replace(/\\s+/g,' ').trim();
          if(!/[\\u4e00-\\u9fa5A-Za-z0-9]/.test(ptxt))continue;
          if(ps.visibility==='hidden'||ps.display==='none')continue;
          var pop=op*parseFloat(ps.opacity||'1');
          if(pop<=0.05)continue;
          var pbg=bg,pbgc=parse(ps.backgroundColor);
          if(pbgc.a>0)pbg=blend(pbgc,pbg);
          var pfg=parse(ps.color);pfg.a=pfg.a*pop;
          var pcr=ratio(blend(pfg,pbg),pbg);
          var pfs=parseFloat(ps.fontSize)||fs||12;
          var pfw=parseInt(ps.fontWeight,10)||400;
          var plarge=pfs>=24||(pfs>=18.66&&pfw>=700);
          var pneed=plarge?3:4.5;
          pseudoN++;
          if(pcr<pneed){
            pushBad(out,seen,tagOf(el)+pd+'|'+ps.color+'|'+Math.round(pfs)+'|'+Math.round(pcr*100),{
              sel:tagOf(el)+pd,text:ptxt.slice(0,24),fg:ps.color,bg:'rgb('+Math.round(pbg.r)+','+Math.round(pbg.g)+','+Math.round(pbg.b)+')',
              cr:Math.round(pcr*100)/100,fs:Math.round(pfs),op:Math.round(pop*100)/100,need:pneed
            });
          }
        }
      }
      return {bad:out,checked:n,pseudo:pseudoN,skippedImg:imgSkip,disabled:disN,svgText:svgN};
    }
    return {scan:scan,ratio:function(c1,c2){return ratio(parse(c1),parse(c2));},lum:lum,parse:parse};
  })()`;

  const tok = await page.eval(`(function(){
    var h=${helper};
    var cs=getComputedStyle(document.documentElement);
    function g(n){return cs.getPropertyValue(n).trim();}
    var pairs=[
      ['ink-3/paper','--ink-3','--paper'],['ink-3/paper-2','--ink-3','--paper-2'],['ink-3/paper-3','--ink-3','--paper-3'],
      ['gold/paper','--gold','--paper'],['gold/paper-2','--gold','--paper-2'],['gold/gold-soft','--gold','--gold-soft'],
      ['ink-2/paper','--ink-2','--paper']
    ];
    var out={};
    for(var i=0;i<pairs.length;i++){
      var a=pairs[i][0],fc=g(pairs[i][1]),bc=g(pairs[i][2]);
      out[a]={fg:fc,bg:bc,cr:Math.round(h.ratio(fc,bc)*100)/100};
    }
    out.values={ink3:g('--ink-3'),gold:g('--gold')};
    return out;
  })()`);
  const tokOk = ["ink-3/paper","ink-3/paper-2","ink-3/paper-3","gold/paper","gold/paper-2","gold/gold-soft","ink-2/paper"]
    .every((k) => tok[k] && tok[k].cr >= 4.5);
  chk(tokOk, "主题弱文字与金色强调在纸面/卡片/浅金底上对比度达到 4.5", tok);

  const hero = await page.eval(`(function(){
    var h=${helper},out={};
    var names=['.hero-ver','.hero-re-note','.hero-re-sub'];
    for(var i=0;i<names.length;i++){
      var el=document.querySelector('#app '+names[i]);
      if(!el)continue;
      var cs=getComputedStyle(el);
      out[names[i]]={color:cs.color,crBase:Math.round(h.ratio(cs.color,'#1C3C5E')*100)/100,crLight:Math.round(h.ratio(cs.color,'#2D5781')*100)/100};
    }
    return out;
  })()`);
  const heroOk = hero[".hero-ver"] && hero[".hero-ver"].crBase >= 4.5 && hero[".hero-ver"].crLight >= 4.5
    && (!hero[".hero-re-note"] || (hero[".hero-re-note"].crBase >= 4.5 && hero[".hero-re-note"].crLight >= 4.5))
    && (!hero[".hero-re-sub"] || (hero[".hero-re-sub"].crBase >= 4.5 && hero[".hero-re-sub"].crLight >= 4.5));
  chk(heroOk, "标题台版本号与续玩提示在深蓝渐变最亮处对比度达到 AA", hero);

  const start = await page.eval(`(function(){var h=${helper};return h.scan(document.body);})()`);
  chk(start.bad.length === 0 && start.checked >= 50, "开局首页可见文字对比度达到 AA", { checked: start.checked, badN: start.bad.length, bad: start.bad.slice(0, 3) });

  const steps = await page.eval(`(function(){
    var h=${helper},out={};
    for(var s=2;s<=6;s++){
      try{startStepGo(s);out['step'+s]=h.scan(document.body);}catch(e){out['step'+s]={bad:[{err:String(e).slice(0,80)}],checked:0,pseudo:0};}
    }
    try{startStepGo(1);}catch(e){}
    return out;
  })()`);
  const stepBad = [];
  let stepChecked = 0, stepPseudo = 0;
  for (const k of Object.keys(steps)) {
    stepChecked += steps[k].checked || 0;
    stepPseudo += steps[k].pseudo || 0;
    for (const x of (steps[k].bad || [])) stepBad.push({ where: k, ...x });
  }
  chk(stepBad.length === 0 && stepChecked >= 300,
    "开局 2–6 步可见文字对比度达到 AA", { checked: stepChecked, pseudo: stepPseudo, badN: stepBad.length, bad: stepBad.slice(0, 3) });

  const wiz = await page.eval(`(function(){
    var h=${helper},items=[],doneN=0;
    for(var s=1;s<=6;s++){
      try{startStepGo(s);}catch(e){continue;}
      var ic=document.querySelectorAll('#app .wstep i');
      for(var i=0;i<ic.length;i++){
        var el=ic[i],cs=getComputedStyle(el),pa=el.parentElement;
        var done=pa&&pa.classList.contains('done');
        var cr=Math.round(h.ratio(cs.color,cs.backgroundColor)*100)/100;
        if(done)doneN++;
        items.push({step:s,done:!!done,fg:cs.color,bg:cs.backgroundColor,cr:cr});
      }
    }
    try{startStepGo(1);}catch(e){}
    var min=99;for(var z=0;z<items.length;z++)if(items[z].cr<min)min=items[z].cr;
    return {n:items.length,doneN:doneN,min:min,bad:items.filter(function(x){return x.cr<4.5;}).slice(0,3)};
  })()`);
  chk(wiz.n >= 6 && wiz.doneN >= 1 && wiz.min >= 4.5,
    "开局向导当前/已完成步骤序号图标对比度达到 AA", wiz);

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  const screens = ["home","admin","annals","bank","budget","charter","command","crforce","crisis","dossier","economy","election","ent","estate","factions","family","forecast","gazette","globe","handbook","hh","history","intl","items","leadership","live","map","meeting","memoir","music","news","poker","policy","rank","slots","stock","timeline","travel","visit","warhome","worldarc"];
  const body = await page.eval(`(function(){
    var h=${helper},out={opened:0,bad:[],checked:0,pseudo:0,disabled:0,skippedImg:0,svgText:0,empty:[],caps:[],capsN:0};
    function gradMin(el){
      var e=el,g=null;
      while(e&&e.nodeType===1){var s=getComputedStyle(e);if(s.backgroundImage&&s.backgroundImage.indexOf('linear-gradient')>=0){g=s.backgroundImage;break;}e=e.parentElement;}
      if(!g)return null;
      var cs=getComputedStyle(el);
      var re=/rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?\\s*\\)/g,m,min=99;
      while((m=re.exec(g))){
        var a=m[4]===undefined?1:+m[4];
        var bg='rgb('+Math.round((+m[1])*a+255*(1-a))+','+Math.round((+m[2])*a+255*(1-a))+','+Math.round((+m[3])*a+255*(1-a))+')';
        var cr=h.ratio(cs.color,bg);
        if(cr<min)min=cr;
      }
      if(min===99)return null;
      var fs=parseFloat(cs.fontSize)||12,fw=parseInt(cs.fontWeight,10)||400;
      var need=(fs>=24||(fs>=18.66&&fw>=700))?3:4.5;
      return {cr:Math.round(min*100)/100,need:need,fs:Math.round(fs),fg:cs.color};
    }
    function capScan(label,root){
      var els=(root||document.getElementById('app')).querySelectorAll('.hxa-cap,.hxa-rib figcaption');
      for(var i=0;i<els.length;i++){
        var cap=els[i],kids=[cap],ch=cap.querySelectorAll('b,span');
        for(var j=0;j<ch.length;j++)kids.push(ch[j]);
        for(var k=0;k<kids.length;k++){
          var nd=kids[k],tx='';
          for(var q=0;q<nd.childNodes.length;q++){if(nd.childNodes[q].nodeType===3){tx+=nd.childNodes[q].nodeValue;}}
          tx=tx.replace(/\\s+/g,' ').trim();
          if(!tx)continue;
          var gm=gradMin(nd);
          if(!gm)continue;
          out.capsN++;
          if(gm.cr<gm.need)out.caps.push({where:label,sel:nd.tagName.toLowerCase()+'.'+(nd.className||''),text:tx.slice(0,16),cr:gm.cr,need:gm.need,fs:gm.fs,fg:gm.fg});
        }
      }
    }
    function scan(label,root){
      var el=root||document.getElementById('app');
      if(!el)return;
      var rr=h.scan(el);
      out.checked+=rr.checked;out.pseudo+=rr.pseudo;out.disabled+=rr.disabled||0;
      out.skippedImg+=rr.skippedImg||0;out.svgText+=rr.svgText||0;
      capScan(label,el);
      if(!rr.checked)out.empty.push(label);
      if(rr.bad.length)out.bad.push({where:label,items:rr.bad.slice(0,3)});
    }
    closeScreen();render();
    scan('home');
    var det=document.querySelector('details.id-fold');
    if(det){det.open=true;scan('home:idopen');det.open=false;}
    var names=${JSON.stringify(screens)};
    for(var i=0;i<names.length;i++){
      try{
        closeScreen();G.screen=names[i];render();
        if(!document.querySelector('#app .screen,#app .stk-wrap'))continue;
        out.opened++;scan(names[i]);
      }catch(e){out.bad.push({where:names[i]+':err',items:[{err:String(e).slice(0,80)}]});}
    }
    function tabScan(name,sel,limit){
      var n0=0;
      try{closeScreen();openScreen(name);n0=document.querySelectorAll('#app '+sel).length;}catch(e){return;}
      for(var i=0;i<n0;i++){
        if(i>=(limit||14))break;
        try{
          closeScreen();openScreen(name);
          var bs=document.querySelectorAll('#app '+sel);
          if(!bs[i])break;
          bs[i].click();
          scan(name+':'+sel+':'+i);
        }catch(e){out.bad.push({where:name+':'+sel+':err',items:[{err:String(e).slice(0,80)}]});}
      }
    }
    var tabs=[['economy','.eco-tab'],['bank','.bk-tab'],['estate','.es-tab'],['romance','.rom-tab'],['music','.mus-tab'],['history','.hs-tab'],['intl','.itl-tab']];
    for(var t=0;t<tabs.length;t++)tabScan(tabs[t][0],tabs[t][1]);
    try{
      closeScreen();openScreen('stock');
      var sb=document.querySelector('#app .stk-btn');
      if(sb){
        sb.click();
        var n1=document.querySelectorAll('#app .stk-tab').length;
        for(var j=0;j<n1&&j<8;j++){
          closeScreen();openScreen('stock');
          var sb2=document.querySelector('#app .stk-btn');if(sb2)sb2.click();
          var b2=document.querySelectorAll('#app .stk-tab');if(!b2[j])break;
          b2[j].click();scan('stock:'+j);
        }
      }
    }catch(e){out.bad.push({where:'stock:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      closeScreen();openScreen('intl');
      if(HX.intl && HX.intl.setView)HX.intl.setView('list');
      var card=document.querySelector('#app .itl-card');
      if(card){
        card.click();
        var n2=document.querySelectorAll('#app .itl-dtab').length;
        for(var k=0;k<n2;k++){
          closeScreen();openScreen('intl');
          var c2=document.querySelector('#app .itl-card');if(c2)c2.click();
          var b3=document.querySelectorAll('#app .itl-dtab');if(!b3[k])break;
          b3[k].click();scan('intlDetail:'+k);
        }
      }
    }catch(e){out.bad.push({where:'intlDetail:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      closeScreen();openScreen('globe');
      HX.globe.act('tab','firms');
      var f=document.querySelector('#app .gl-firm');
      if(f){f.click();scan('globeDetail');}
    }catch(e){out.bad.push({where:'globeDetail:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      closeScreen();openScreen('worldarc');
      var wv=['news','countries','people','roster'];
      for(var w=0;w<wv.length;w++){HX.worldArc.setTab(wv[w]);scan('worldarc:'+wv[w]);}
    }catch(e){out.bad.push({where:'worldarc:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      var npcs=(G.world.npcs||[]).filter(function(n){return !n.dead;});
      if(npcs.length&&HX.talk){var r=HX.talk.start(G,npcs[0].id,{via:'visit'});if(r&&r.ok)scan('talk');}
    }catch(e){out.bad.push({where:'talk:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      closeScreen();G.screen='dossier';render();
      var npcs2=(G.world.npcs||[]);
      for(var q=0;q<npcs2.length&&q<4;q++){
        openPerson(npcs2[q].id);
        var m=document.querySelector('.modal');
        if(m){var rr=h.scan(m);out.checked+=rr.checked;out.pseudo+=rr.pseudo;out.disabled+=rr.disabled||0;if(rr.bad.length)out.bad.push({where:'dossier:'+q,items:rr.bad.slice(0,3)});}
        closePerson();
      }
    }catch(e){out.bad.push({where:'dossier:err',items:[{err:String(e).slice(0,80)}]});}
    try{
      closeScreen();openScreen('policy');
      var pt=document.querySelectorAll('#app .polx-tab');
      for(var z=0;z<pt.length&&z<4;z++){
        closeScreen();openScreen('policy');
        var pt2=document.querySelectorAll('#app .polx-tab');if(!pt2[z])break;
        pt2[z].click();scan('policy:'+z);
      }
    }catch(e){out.bad.push({where:'policy:err',items:[{err:String(e).slice(0,80)}]});}
    closeScreen();render();
    return out;
  })()`);
  chk(body.opened >= 35 && body.bad.length === 0 && body.checked >= 800 && body.pseudo >= 1,
    "首页身份卡（含伪元素）、全部可打开全屏页与主要子页签可见文字对比度达到 AA", { opened: body.opened, checked: body.checked, pseudo: body.pseudo, disabled: body.disabled, skippedImg: body.skippedImg, svgText: body.svgText, empty: body.empty.slice(0, 5), badN: body.bad.length, bad: body.bad.slice(0, 4) });
  chk(body.capsN >= 1 && body.caps.length === 0,
    "照片图注（.hxa-cap / .hxa-rib）在白底最差渐变档上对比度达到 AA", { capsN: body.capsN, badN: body.caps.length, bad: body.caps.slice(0, 3) });

  const v9 = await page.eval(`(function(){
    var h=${helper};
    var box=document.createElement('div');
    box.style.cssText='position:fixed;left:-9999px;top:0;background:#EFEDE7;';
    var a=document.createElement('div');a.className='v9-life-meta';a.textContent='测试';box.appendChild(a);
    var b=document.createElement('div');b.className='v9-life-note';b.textContent='测试';box.appendChild(b);
    document.body.appendChild(box);
    var ca=getComputedStyle(a).color,cb=getComputedStyle(b).color;
    var out={meta:{color:ca,cr:Math.round(h.ratio(ca,'#EFEDE7')*100)/100},note:{color:cb,cr:Math.round(h.ratio(cb,'#EFEDE7')*100)/100}};
    box.parentNode.removeChild(box);
    return out;
  })()`);
  chk(v9.meta.cr >= 4.5 && v9.note.cr >= 4.5,
    "人物一生履历元信息与推定说明文字对比度达到 AA", v9);

  const live = await page.eval(`(function(){
    var h=${helper};
    closeScreen();openScreen('live');
    var card=document.querySelector('#app .lv-card');
    if(!card)return {err:'no-card'};
    card.click();
    var kind=document.querySelector('#app .lv-cover .lv-kind');
    if(!kind)return {err:'no-kind'};
    var res={};
    var kcs=getComputedStyle(kind),op=1,e=kind;
    while(e&&e.nodeType===1){op*=parseFloat(getComputedStyle(e).opacity||'1');e=e.parentElement;}
    res.kind={text:kind.textContent.slice(0,12),fg:kcs.color,bg:kcs.backgroundColor,op:Math.round(op*100)/100,cr:Math.round(h.ratio(kcs.color,kcs.backgroundColor)*100)/100};
    function gradMin(el){
      var e=el,g=null;
      while(e&&e.nodeType===1){var s=getComputedStyle(e);if(s.backgroundImage&&s.backgroundImage.indexOf('linear-gradient')>=0){g=s.backgroundImage;break;}e=e.parentElement;}
      if(!g)return null;
      var cs=getComputedStyle(el);
      var re=/rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+))?\\s*\\)/g,m,min=99;
      while((m=re.exec(g))){
        var a=m[4]===undefined?1:+m[4];
        var bg='rgb('+Math.round((+m[1])*a+255*(1-a))+','+Math.round((+m[2])*a+255*(1-a))+','+Math.round((+m[3])*a+255*(1-a))+')';
        var cr=h.ratio(cs.color,bg);if(cr<min)min=cr;
      }
      if(min===99)return null;
      var fs=parseFloat(cs.fontSize)||12,fw=parseInt(cs.fontWeight,10)||400;
      var need=(fs>=24||(fs>=18.66&&fw>=700))?3:4.5;
      return {cr:Math.round(min*100)/100,need:need,fs:Math.round(fs)};
    }
    var h2=document.querySelector('#app .lv-cover .lv-cover-t h2');
    var sub=document.querySelector('#app .lv-cover .lv-cover-t > span:last-child');
    res.h2=h2?gradMin(h2):null;
    res.sub=sub?gradMin(sub):null;
    closeScreen();render();
    return res;
  })()`);
  const liveOk = !live.err && live.kind && live.kind.op >= 0.99 && live.kind.cr >= 4.5
    && live.h2 && live.h2.cr >= live.h2.need && live.sub && live.sub.cr >= live.sub.need;
  chk(liveOk, "直播详情封面体裁徽标与标题/副文达到 AA（渐变最差档对白底）", live);

  const sea = await page.eval(`(function(){
    var h=${helper};
    closeScreen();
    try{if(HX.intl&&HX.intl.clearSel)HX.intl.clearSel();}catch(e){}
    try{if(HX.intl&&HX.intl.setView)HX.intl.setView('world');}catch(e){}
    openScreen('intl');
    var svg=document.querySelector('#app .wm-svg');
    if(!svg)return {err:'no-svg'};
    var baseEl=svg.querySelector('.wm-base');
    var hasBase=!!baseEl&&getComputedStyle(baseEl).display!=='none';
    var txts=svg.querySelectorAll('.wm-sealb'),items=[];
    for(var i=0;i<txts.length;i++){
      var t=txts[i],r=t.previousElementSibling,ts=getComputedStyle(t);
      var fill=ts.fill||ts.color;
      var rect=(r&&r.classList&&r.classList.contains('wm-seabg'))?r:null;
      var rs=rect?getComputedStyle(rect):null;
      var bg=rs?rs.fill:'';
      var cr=rect?h.ratio(fill,bg):0;
      var tb=t.getBBox(),rb=rect?rect.getBBox():null;
      var pad=rb?{l:Math.round((tb.x-rb.x)*10)/10,t:Math.round((tb.y-rb.y)*10)/10,r:Math.round((rb.x+rb.width-(tb.x+tb.width))*10)/10,b:Math.round((rb.y+rb.height-(tb.y+tb.height))*10)/10}:null;
      items.push({txt:t.textContent,fill:fill,bg:bg,cr:Math.round(cr*100)/100,pad:pad});
    }
    closeScreen();render();
    return {n:txts.length,base:hasBase,items:items};
  })()`);
  const seaOk = !sea.err && sea.n === 5 && sea.items.every(it =>
    it.cr >= 4.5 && it.pad && it.pad.l >= 4 && it.pad.t >= 4 && it.pad.r >= 4 && it.pad.b >= 4);
  chk(seaOk, "世界地图 5 处海域标注均有不透明底衬且文字对比度达到 AA", sea);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish19 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
