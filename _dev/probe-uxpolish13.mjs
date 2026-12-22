// 体验打磨第十六批：搜索/金额/下拉表单控件都有可访问名称，按钮不出现无名称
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

  const helper = `(function(){
    function txt(e){return (e&&e.textContent?e.textContent:'').replace(/\\s+/g,' ').trim();}
    function nameOf(el){
      if(!el)return '';
      var a=el.getAttribute('aria-label');
      if(a&&a.trim())return a.trim();
      var lb=el.getAttribute('aria-labelledby');
      if(lb){var parts=lb.split(/\\s+/),s='';for(var i=0;i<parts.length;i++){var e2=document.getElementById(parts[i]);if(e2)s+=' '+txt(e2);}if(s.trim())return s.trim();}
      var id=el.id;
      if(id){var l=document.querySelector('label[for="'+id+'"]');if(l&&txt(l))return txt(l);}
      var p=el.closest?el.closest('label'):null;
      if(p&&txt(p))return txt(p);
      var t=el.getAttribute('title');
      if(t&&t.trim())return t.trim();
      if(el.tagName==='IMG'&&el.getAttribute('alt'))return el.getAttribute('alt').trim();
      if(el.tagName==='BUTTON'||el.tagName==='A'||el.getAttribute('role')==='button'){var tv=txt(el);if(tv)return tv;}
      return '';
    }
    function visible(el){return !!(el&&el.getClientRects&&el.getClientRects().length);}
    function missingForms(root){
      var out=[],els=root.querySelectorAll('input,select,textarea');
      for(var i=0;i<els.length;i++){var e=els[i];if(!visible(e)||e.type==='hidden')continue;if(!nameOf(e))out.push((e.id||e.tagName)+'|'+(e.getAttribute('placeholder')||e.type||''));}
      return out;
    }
    function missingButtons(root){
      var out=[],els=root.querySelectorAll('button,[role="button"]');
      for(var i=0;i<els.length;i++){var b=els[i];if(!visible(b))continue;if(!nameOf(b))out.push((b.id||b.className||b.tagName)+'|'+(b.getAttribute('onclick')||'').slice(0,30));}
      return out;
    }
    return {txt:txt,nameOf:nameOf,visible:visible,missingForms:missingForms,missingButtons:missingButtons};
  })()`;

  const A = await page.eval(`(function(){
    var h=${helper};
    startStepGo(5);
    var a=document.getElementById('pcNameInput');
    var pc=a?h.nameOf(a):'';
    startStepGo(6);
    var b=document.getElementById('seedInput');
    return {pc:pc,seed:b?h.nameOf(b):''};
  })()`);
  chk(A.pc === "姓名" && A.seed === "命运种子",
    "开局页姓名与命运种子输入框具备可访问名称", A);

  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX");

  const B = await page.eval(`(function(){
    var h=${helper};
    var res={};
    function nm(sel){var e=document.querySelector(sel);return e?h.nameOf(e):'';}
    closeScreen();openScreen('news');res.news=nm('#nws-q');
    closeScreen();openScreen('globe');HX.globe.act('tab','firms');res.globe=nm('#gl-q');
    closeScreen();openScreen('history');HX.histsim.setTab('search');res.history=nm('#hsSearchInput');
    closeScreen();openScreen('intl');HX.intl.setView('list');res.intl=nm('#itl-q');
    closeScreen();openScreen('bank');HX.bank.setTab('acct');res.bk=nm('#bkAmt');
    HX.bank.setTab('dep');res.bkDep=nm('#bkDepAmt')+'|'+nm('#bkTerm');
    HX.bank.setTab('loan');res.bkLoan=nm('#bkLoanAmt')+'|'+nm('#bkLoanKind')+'|'+nm('#bkLoanTerm');
    closeScreen();openScreen('estate');HX.estate.setTab('buy');res.esBuy=nm('#esDist')+'|'+nm('#esArea')+'|'+nm('#esDeco')+'|'+nm('#esPay');
    HX.estate.setTab('rent');res.esRent=nm('#esRDist')+'|'+nm('#esRArea');
    closeScreen();openScreen('worldarc');
    res.wa=nm('#wa-q');
    HX.worldArc.setTab('news');res.waNews=nm('#wa-nq')+'|'+nm('select.wa-sel');
    HX.worldArc.setTab('countries');res.waCountry=nm('#wa-cc');
    closeScreen();render();
    return res;
  })()`);
  chk(B.news === "搜索新闻" && B.globe === "搜索全球经济名称、代码或国家" && B.history === "搜索历史档案"
      && B.intl === "搜索国家、首都或领导人" && B.bk === "现金与活期存取金额"
      && B.bkDep === "定期存款金额|存款期限" && B.bkLoan === "贷款金额|贷款类型|贷款期限"
      && B.esBuy === "买房区位|买房面积|买房装修|买房付款方式" && B.esRent === "租房区位|租房面积"
      && B.wa === "搜索世界档案人物" && B.waNews === "搜索世界档案新闻|新闻国家或地区筛选"
      && B.waCountry === "选择国家或地区",
    "新闻/全球经济/历史/列国/银行/房产/世界档案主要控件都有准确可访问名称", B);

  const C = await page.eval(`(function(){
    var h=${helper};
    var out={bad:[],checked:0};
    function scan(label){
      if(!document.querySelector('#app .screen,#app .stk-wrap'))return;
      out.checked++;
      var m=h.missingForms(document.getElementById('app'));
      if(m.length)out.bad.push(label+':'+m.slice(0,4).join(','));
    }
    function tabs(name,setter,list){
      closeScreen();openScreen(name);
      for(var i=0;i<list.length;i++){
        try{setter(list[i]);scan(name+':'+list[i]);}catch(e){out.bad.push(name+':'+list[i]+':err');}
      }
    }
    tabs('globe',function(t){HX.globe.act('tab',t);},['home','exchanges','firms','chain','macro','history','news','detail']);
    tabs('history',function(t){HX.histsim.setTab(t);},['overview','year','chronicle','finance','factions','people','enterprises','regions','military','banking','search']);
    tabs('bank',function(t){HX.bank.setTab(t);},['home','acct','dep','plan','fund','loan','flow']);
    tabs('estate',function(t){HX.estate.setTab(t);},['home','buy','rent','car']);
    tabs('worldarc',function(t){HX.worldArc.setTab(t);},['people','roster','news','countries']);
    closeScreen();openScreen('intl');
    var vs=['world','list','table','orgs','log','climate'];
    for(var v=0;v<vs.length;v++){try{HX.intl.setView(vs[v]);scan('intl:'+vs[v]);}catch(e){out.bad.push('intl:'+vs[v]+':err');}}
    closeScreen();render();
    return out;
  })()`);
  chk(C.checked >= 30 && C.bad.length === 0,
    "全球经济/历史/银行/房产/世界档案/列国各页签均无缺失可访问名称的表单控件", C);

  const D = await page.eval(`(function(){
    var h=${helper};
    var names=['admin','annals','bank','budget','charter','command','crforce','crisis','dossier','economy','election','ent','estate','factions','family','forecast','gazette','globe','handbook','hh','history','intl','items','leadership','live','map','meeting','memoir','music','news','poker','policy','rank','slots','stock','timeline','travel','visit','warhome','worldarc'];
    var badForms=[],badBtns=[],nForms=0,nBtns=0,opened=0;
    for(var i=0;i<names.length;i++){
      try{
        closeScreen();G.screen=names[i];render();
        var sc=document.querySelector('#app .screen,#app .stk-wrap');
        if(!sc)continue;
        opened++;
        var app=document.getElementById('app');
        var fs=app.querySelectorAll('input,select,textarea');
        for(var j=0;j<fs.length;j++){if(!h.visible(fs[j])||fs[j].type==='hidden')continue;nForms++;}
        var mf=h.missingForms(app);if(mf.length)badForms.push(names[i]+':'+mf.slice(0,2).join(','));
        var bs=app.querySelectorAll('button,[role="button"]');
        for(var k=0;k<bs.length;k++){if(h.visible(bs[k]))nBtns++;}
        var mb=h.missingButtons(app);if(mb.length)badBtns.push(names[i]+':'+mb.slice(0,2).join(','));
      }catch(e){badForms.push(names[i]+':err');}
    }
    closeScreen();render();
    return {opened:opened,nForms:nForms,nBtns:nBtns,badFormsN:badForms.length,badForms:badForms.slice(0,6),badBtnsN:badBtns.length,badBtns:badBtns.slice(0,6)};
  })()`);
  chk(D.opened >= 35 && D.nForms > 0 && D.nBtns > 0 && D.badFormsN === 0 && D.badBtnsN === 0,
    "全部可打开全屏页可见输入/下拉/文本域与按钮均有可访问名称", D);

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish13 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
