// 体验打磨第十九批：文字与背景对比度达到 WCAG AA（跳过图片/深色渐变底上的文字）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 500));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");

  const helper = `(function(){
    function parse(c){
      c=(c||'').trim();
      if(c.charAt(0)==='#'){
        var h=c.slice(1);
        if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
        if(h.length>=6)return {r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16),a:1};
        return {r:0,g:0,b:0,a:0};
      }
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
        if(chain[i]!==document.body&&chain[i]!==document.documentElement&&s.backgroundImage&&s.backgroundImage!=='none')img=true;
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
    function scan(root){
      root=root||document.body;
      var out=[],seen={};
      var els=root.querySelectorAll('*');
      for(var i=0;i<els.length;i++){
        var el=els[i];
        if(el.closest('svg'))continue;
        if(el.closest('[aria-hidden="true"]'))continue;
        if(el.closest('script,style,noscript,template'))continue;
        var txt='';
        for(var j=0;j<el.childNodes.length;j++){var n=el.childNodes[j];if(n.nodeType===3)txt+=n.nodeValue;}
        txt=txt.replace(/\\s+/g,' ').trim();
        if(!txt)continue;
        if(el.getClientRects().length===0)continue;
        var cs=getComputedStyle(el);
        if(cs.visibility==='hidden'||cs.display==='none')continue;
        var rect=el.getBoundingClientRect();
        if(rect.width<1||rect.height<1)continue;
        var op=opChain(el);
        if(op<=0.05)continue;
        var eb=effBg(el);if(eb.img)continue;
        var bg=eb.bg;
        var fg=parse(cs.color);fg.a=fg.a*op;
        var eff=blend(fg,bg);
        var cr=ratio(eff,bg);
        var fs=parseFloat(cs.fontSize)||12;
        var fw=parseInt(cs.fontWeight,10)||400;
        var large=fs>=24||(fs>=18.66&&fw>=700);
        var need=large?3:4.5;
        if(cr+0.02<need){
          var key=tagOf(el)+'|'+cs.color+'|'+Math.round(fs)+'|'+Math.round(cr*100);
          if(!seen[key]){
            seen[key]=1;
            out.push({sel:tagOf(el),text:txt.slice(0,24),fg:cs.color,bg:'rgb('+Math.round(bg.r)+','+Math.round(bg.g)+','+Math.round(bg.b)+')',cr:Math.round(cr*100)/100,fs:Math.round(fs),op:Math.round(op*100)/100,need:need});
          }
        }
      }
      return out;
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
    .every((k) => tok[k] && tok[k].cr >= 4.48);
  chk(tokOk, "主题弱文字与金色强调在纸面/卡片/浅金底上对比度达到 4.5", tok);

  const start = await page.eval(`(function(){var h=${helper};return h.scan(document.body);})()`);
  chk(start.length === 0, "开局首页可见文字对比度达到 AA", start.slice(0, 3));

  const steps = await page.eval(`(function(){
    var h=${helper},out={};
    for(var s=2;s<=6;s++){
      try{startStepGo(s);out['step'+s]=h.scan(document.body);}catch(e){out['step'+s]=[{err:String(e).slice(0,80)}];}
    }
    try{startStepGo(1);}catch(e){}
    return out;
  })()`);
  const stepBad = [];
  for (const k of Object.keys(steps)) for (const x of steps[k]) stepBad.push({ where: k, ...x });
  chk(stepBad.length === 0, "开局 2–6 步可见文字对比度达到 AA", stepBad.slice(0, 3));

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  const screens = ["home","admin","annals","bank","budget","charter","command","crforce","crisis","dossier","economy","election","ent","estate","factions","family","forecast","gazette","globe","handbook","hh","history","intl","items","leadership","live","map","meeting","memoir","music","news","poker","policy","rank","slots","stock","timeline","travel","visit","warhome","worldarc"];
  const body = await page.eval(`(function(){
    var h=${helper},out={opened:0,bad:[]};
    function scan(label,root){
      var el=root||document.getElementById('app');
      if(!el)return;
      var b=h.scan(el);
      if(b.length)out.bad.push({where:label,items:b.slice(0,3)});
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
        var b4=h.scan(document.querySelector('.modal')||document.body);
        if(b4.length)out.bad.push({where:'dossier:'+q,items:b4.slice(0,3)});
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
  chk(body.opened >= 35 && body.bad.length === 0,
    "首页展开身份卡、全部可打开全屏页与主要子页签可见文字对比度达到 AA", { opened: body.opened, badN: body.bad.length, bad: body.bad.slice(0, 4) });

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish19 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
