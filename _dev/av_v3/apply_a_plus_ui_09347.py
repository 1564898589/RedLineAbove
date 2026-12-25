# -*- coding: utf-8 -*-
import io, json

IDX = 'index.html'
SRC_MAP = 'src/world/map.js'

def read_lf(p):
    with io.open(p, 'r', encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')

def write_crlf(p, text):
    with io.open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(text.replace('\n', '\r\n'))

def write_lf(p, text):
    with io.open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(text)

def replace_fn_span(text, sig, new_fn):
    cnt = text.count(sig)
    assert cnt == 1, (sig, 'count', cnt)
    i = text.index(sig)
    b = text.index('{', i)
    depth = 0
    for k in range(b, len(text)):
        ch = text[k]
        if ch == '{': depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                return text[:i] + new_fn + text[k+1:], text[i:k+1]
    raise RuntimeError('no closing brace for ' + sig)

# ---------- 1. Map continuous ramps ----------
RAMP_HEX = {
    'pop':       ['#F0ECE2', '#CBD8DF', '#9BB4C4', '#6489A1', '#3D647E'],
    'res':       ['#F2EFE4', '#D8E2C8', '#B3C89B', '#84A46B', '#587E4B'],
    'fac':       ['#F4EEE2', '#E8D6BE', '#D5B48B', '#B8885A', '#8F5E38'],
    'fiscal':    ['#EEF0E6', '#CFDEC9', '#9FC0A6', '#659B7B', '#397355'],
    'ent':       ['#ECEFF0', '#C7D6E0', '#94B2C6', '#5D87A4', '#355D7C'],
    'proj':      ['#F3ECE4', '#E8CFC0', '#D6A88C', '#BC7958', '#94492F'],
    'road':      ['#F0EDF1', '#DCD3E3', '#BFAECB', '#9680A8', '#6A527F'],
    'rail':      ['#EEEDF3', '#D3D3E6', '#ABAED2', '#7D82B0', '#525888'],
    'traffic':   ['#ECF0F0', '#CCDDDC', '#9BBFBC', '#679E9B', '#3B7272'],
    'policy':    ['#EDF1EC', '#CFE0D5', '#9EC4B2', '#649E86', '#3A735C'],
    'eco':       ['#F0F2E6', '#D6E2BE', '#ABC98D', '#7BA65E', '#4E7A38'],
    'live':      ['#F3EFE3', '#E5DCBC', '#CEBC8A', '#AE9854', '#806E32'],
    'safe':      ['#EDF0F2', '#D1DAE1', '#A6B8C6', '#748FA4', '#4A687E'],
    'watch':     ['#F5EEE6', '#EDD3B9', '#DDAE84', '#C27F4E', '#94552C'],
    'ind':       ['#ECEEF0', '#CBD3DC', '#9BAAB9', '#6B8094', '#42596E'],
    'talent':    ['#F0EEF3', '#D9D2E6', '#B3A4CD', '#8371AC', '#56427F'],
    'potential': ['#EDF1EE', '#CBDDD5', '#95BCAC', '#5E987F', '#346B55'],
}

JS_MAP_HELPERS = """/* 非经济/地形图层：按 32 省实测 min–max 归一的五锚点连续色阶（图例与填色同一套 ramp） */
var MP_CONT_HEX=""" + json.dumps(RAMP_HEX, ensure_ascii=False, separators=(',', ':')) + """;
var MP_CONT_RAMPS={},_mpLS={layer:"",min:0,max:1,t:0};
(function(){
  for(var k in MP_CONT_HEX){
    if(!MP_CONT_HEX.hasOwnProperty(k))continue;
    var arr=MP_CONT_HEX[k],st=[];
    for(var i=0;i<arr.length;i++)st.push({v:i/(arr.length-1),c:arr[i]});
    MP_CONT_RAMPS[k]=st;
  }
})();
function mpLayerVal(k,layer){
  if(layer==="pop"){var avg=nationalPopLive()/MAP_REGIONS.length;return avg>0?regionPop(k)/avg:1;}
  if(layer==="res")return (RES_BY_PROV[k]||[]).length;
  if(layer==="fac")return (typeof hxProvFacCount==="function")?hxProvFacCount(k):0;
  var m=mpLayerMetric(k,layer);
  return (m&&isFinite(Number(m.n)))?Number(m.n):0;
}
function mpLayerProvKeys(){
  if(typeof GEO_SHAPES!=="undefined"&&GEO_SHAPES)return Object.keys(GEO_SHAPES);
  return MAP_REGIONS.map(function(r){return r.k;});
}
function mpLayerStats(layer){
  var now=(typeof performance!=="undefined"?performance.now():Date.now());
  if(_mpLS.layer===layer&&(now-_mpLS.t)<1200)return _mpLS;
  var ks=mpLayerProvKeys(),min=Infinity,max=-Infinity;
  for(var i=0;i<ks.length;i++){
    var v=mpLayerVal(ks[i],layer);
    if(!isFinite(v))v=0;
    if(v<min)min=v;if(v>max)max=v;
  }
  if(!isFinite(min)){min=0;max=1;}
  _mpLS={layer:layer,min:min,max:max,t:now};
  return _mpLS;
}
function mpLayerFmtVal(layer,v){
  if(layer==="fiscal"||layer==="policy"||layer==="pop")return Math.round(v*100)+"%";
  var u={res:"种",fac:"处",ent:"家",proj:"个",road:"条",rail:"条",traffic:"条",watch:"项"}[layer];
  if(u)return (Math.round(v*10)/10)+" "+u;
  return Math.round(v)+" 分";
}"""

JS_MP_FILL = """function mpLayerFill(k,layer){
  layer=layer||_mpLayer;
  if(layer==="econ")return mpRampAt(MP_ECON_RAMP,homeEconIndex(k));
  if(layer==="terrain")return "rgba(0,0,0,0)";
  var ramp=MP_CONT_RAMPS[layer]||MP_CONT_RAMPS.fiscal,st=mpLayerStats(layer),v=mpLayerVal(k,layer);
  if(!isFinite(v))v=0;
  var t=st.max>st.min?(v-st.min)/(st.max-st.min):0.5;
  if(t<0)t=0;if(t>1)t=1;
  return mpRampAt(ramp,t);
}"""

JS_MP_LEGEND = """/* 图层图例：econ 保留五锚点芯片，其余数值图层给连续渐变条 + 实测最低/中位/最高值 */
function mpLayLegend(layer){
  layer=layer||_mpLayer;
  if(layer==="terrain")return "";
  if(layer==="econ"){
    var arr=[],econLbl=["0.55 低","0.85","1.08 均","1.35","1.75 高"];
    for(var ei=0;ei<MP_ECON_RAMP.length;ei++)arr.push({c:MP_ECON_RAMP[ei].c,t:econLbl[ei]||String(MP_ECON_RAMP[ei].v)});
    return arr.map(function(x){return '<span class="mp-lg"><i style="background:'+x.c+'"></i>'+esc(x.t)+'</span>';}).join("");
  }
  var ramp=MP_CONT_RAMPS[layer]||MP_CONT_RAMPS.fiscal,st=mpLayerStats(layer);
  var cs=ramp.map(function(s){return s.c;}),mid=(st.min+st.max)/2;
  var title="实测区间 "+mpLayerFmtVal(layer,st.min)+" 至 "+mpLayerFmtVal(layer,st.max)+"，按全国 32 省最低到最高连续着色";
  return '<span class="mp-cont-legend" title="'+esc(title)+'">'
    +'<span class="mp-cl-bar" style="background:linear-gradient(90deg,'+cs.join(',')+')"></span>'
    +'<span class="mp-cl-vals"><i>'+esc(mpLayerFmtVal(layer,st.min))+'</i><i>'+esc(mpLayerFmtVal(layer,mid))+'</i><i>'+esc(mpLayerFmtVal(layer,st.max))+'</i></span>'
    +'</span>';
}"""

# ---------- 2. annalsHtml presentation ----------
JS_ANNALS = r'''function annalsHtml(){
  var H=(G.histsim&&Array.isArray(G.histsim.events))?G.histsim:null, archive=H?H.events.filter(function(e){return e.y<absBase();}):[];
  var leaders=(H&&Array.isArray(H.leaders))?H.leaders.slice().sort(function(a,b){return a.termFrom-b.termFrom;}):[];
  var terms=(G.policy&&G.policy.terms)||[], offset=historicalTermCount(G);
  var list=(G.annals||[]).slice().reverse().map(function(e){
    var term=terms.find(function(t){return t.absStart===e.y;});
    if(!offset||!term||!e.t.includes("）施政纲领《"))return e;
    return Object.assign({},e,{t:e.t.replace(new RegExp("^第"+(term.idx+1)+"届领导集体"),"第"+(term.idx+1+offset)+"届领导集体")});
  });
  archive.forEach(function(e){
    list.push({y:e.y,k:e.type==="教育"||e.type==="医疗"?"pol":"econ",t:e.title+"。"+e.result,historyYear:e.y});
  });
  leaders.forEach(function(l,i){
    list.push({y:l.termFrom,k:"hr",t:"第 "+(i+1)+" 届 · "+l.name+"，"+l.title.replace(/^原/,"")+"（"+l.termFrom+"—"+l.termTo+" 年）。",historyYear:l.termFrom});
  });
  var byY={},order=[];
  list.forEach(function(e){
    if(!byY[e.y]){byY[e.y]=[];order.push(e.y);}
    byY[e.y].push(e);
  });
  order.sort(function(a,b){return b-a;});
  var kindCls={pol:"#8C2F24",econ:"#1F5C43",hr:"#27384B",fac:"#6B4E2E",echo:"#5B4B8A"};
  window._annKind=window._annKind||"all";window._annQ=window._annQ||"";
  var curKind=window._annKind,curQ=window._annQ;
  var body;
  if(order.length){
    var kinds=Object.keys(ANNALS_KINDS);
    var btns='<button type="button" class="an-fbtn'+(!kinds.length||curKind==="all"?" on":"")+'" data-k="all" aria-pressed="'+(curKind==="all"?"true":"false")+'" onclick="hxAnnSetKind(\'all\')">全部</button>';
    btns+=kinds.map(function(k){
      var on=(curKind===k)?" on":"";
      return '<button type="button" class="an-fbtn'+on+'" data-k="'+esc(k)+'" aria-pressed="'+(curKind===k?"true":"false")+'" onclick="hxAnnSetKind(\''+esc(k)+'\')"><i style="background:'+(kindCls[k]||"#27384B")+'"></i>'+esc(ANNALS_KINDS[k])+'</button>';
    }).join("");
    var tools='<div class="an-tools"><div class="an-filters" role="group" aria-label="编年史类别筛选">'+btns+'</div>'
      +'<div class="an-search"><input id="an-q" type="search" value="'+esc(curQ)+'" placeholder="搜人名、工程、年份…" aria-label="检索编年史关键词" oninput="hxAnnSearch(this.value)"><span class="an-count" id="an-count">共 '+list.length+' 条</span></div></div>';
    var groups=order.map(function(y){
      var rows=byY[y].map(function(e){
        var col=kindCls[e.k]||"#27384B", kl=ANNALS_KINDS[e.k]||"事";
        var s=(e.t+" "+y+" "+kl+" "+(e.k||"")).toLowerCase();
        return '<article class="an-item" data-k="'+esc(e.k||"")+'" data-s="'+esc(s)+'" style="--an-c:'+col+'">'
          +'<div class="an-item-h"><span class="an-pill">'+esc(kl)+'</span>'
          +(e.historyYear?'<button type="button" class="mini-btn an-yr-btn" onclick="openAnnalsHistory('+e.historyYear+')">'+e.historyYear+' 年度档案</button>':'')
          +'</div><p class="an-txt">'+esc(e.t)+'</p></article>';
      }).join("");
      return '<section class="an-year-g" data-y="'+y+'"><div class="an-yr">'+y+' 年</div><div class="an-cards">'+rows+'</div></section>';
    }).join("");
    body=tools+'<div class="an-timeline" id="an-timeline">'+groups+'</div><div class="an-none" id="an-none" style="display:none">没有符合当前筛选或关键词的编年记录。</div>';
  }else{
    body=(function(){
      var lg=Object.keys(ANNALS_KINDS).map(function(k){
        return '<span class="an-lg"><i style="background:'+(kindCls[k]||"#27384B")+'"></i>'+ANNALS_KINDS[k]+'</span>';
      }).join("");
      var skel=[["政事","pol","72%"],["经济","econ","88%"],["人事","hr","56%"]].map(function(r){
        return '<div class="an-skel-r"><span class="an-skel-k" style="color:'+kindCls[r[1]]+'">'+r[0]+'</span>'
          +'<span class="an-skel-l" style="width:'+r[2]+'"></span></div>';
      }).join("");
      return '<div class="an-empty"><div class="an-legend">'+lg+'</div>'
        +'<div class="an-skel"><div class="an-skel-h">第 1 年 · 待落笔</div>'+skel+'</div>'
        +'<div class="an-note">编年史还是空的 —— 过完第一年就会在这里落第一页。</div></div>';
    })();
  }
  if(order.length&&(curKind!=="all"||curQ)){
    setTimeout(function(){if(typeof window.hxAnnApply==="function")window.hxAnnApply();},0);
  }
  return '<div class="screen"><div class="screen-in">'
    +screenTop("国家编年史","开局前国史 · 玩家时期实录 · 共 "+list.length+" 条",
      '<button class="icon-btn" onclick="closeScreen()">返回</button>')
    +'<div class="screen-body an-body">'+body+'</div></div></div>';
}'''

# ---------- 3. HX.fx extension ----------
OLD_FX_SNIPPET = """  window.render=function(){
    var b0=bannerSrc(),p0=portraitSrcs(),bw=barWidths();
    var r=origRender.apply(this,arguments);
    try{afterBars(bw);}catch(e){}"""

NEW_FX_SNIPPET = r'''  var lastScrKey=null;
  function scrKey(){
    var g=(typeof G!=="undefined")?G:null;
    return (g?(g.screen||"__desk"):"")+"|"+(location.hash||"");
  }
  function fxScreenTransition(){
    var el=document.querySelector("#app .screen")||document.querySelector("#app > *");
    if(el){el.classList.remove("hx-fx-screen");void el.offsetWidth;el.classList.add("hx-fx-screen");}
    drawPolylines();
  }
  function drawPolylines(){
    setTimeout(function(){
      var list=document.querySelectorAll("#app svg polyline"),n=0;
      for(var i=0;i<list.length&&n<10;i++){
        var p=list[i];if(p.closest&&p.closest("#mp-map-svg"))continue;
        try{
          var cs=getComputedStyle(p);
          if(cs.display==="none"||cs.visibility==="hidden")continue;
          if(cs.strokeDasharray&&cs.strokeDasharray!=="none")continue;
          var len=p.getTotalLength();
          if(!len||len<30)continue;
          p.style.strokeDasharray=len+" "+len;p.style.strokeDashoffset=String(len);
          p.style.transition="none";void p.getBoundingClientRect();
          p.style.transition="stroke-dashoffset .72s cubic-bezier(.25,.7,.3,1)";p.style.strokeDashoffset="0";
          (function(elm){setTimeout(function(){elm.style.strokeDasharray="";elm.style.strokeDashoffset="";elm.style.transition="";},820);})(p);
          n++;
        }catch(e){}
      }
    },40);
  }
  window.render=function(){
    var b0=bannerSrc(),p0=portraitSrcs(),bw=barWidths(),k0=scrKey();
    var r=origRender.apply(this,arguments);
    try{afterBars(bw);}catch(e){}
    try{
      var k1=scrKey();
      if(lastScrKey!==null&&k1!==lastScrKey)fxScreenTransition();
      lastScrKey=k1;
    }catch(e){}'''

OLD_FX_TAIL = """  window.HX=window.HX||{};window.HX.fx={version:"0.93.45",afterBars:afterBars,_barWidths:barWidths};
})();"""

NEW_FX_TAIL = r'''  lastScrKey=scrKey();
  try{
    var mo=new MutationObserver(function(muts){
      for(var i=0;i<muts.length;i++){
        var added=muts[i].addedNodes;
        for(var j=0;j<added.length;j++){
          var nd=added[j];
          if(!nd||nd.nodeType!==1)continue;
          var mods=[];
          if(nd.matches&&nd.matches(".modal"))mods.push(nd);
          if(nd.querySelectorAll){
            var inner=nd.querySelectorAll(".overlay .modal,.cer-overlay .modal,.modal");
            for(var q=0;q<inner.length&&q<6;q++)mods.push(inner[q]);
          }
          for(var m=0;m<mods.length;m++){
            var mEl=mods[m];
            if(!mEl.classList.contains("hx-fx-modal"))mEl.classList.add("hx-fx-modal");
          }
        }
      }
    });
    mo.observe(document.body,{childList:true,subtree:true});
  }catch(e){}
  window.hxAnnApply=function(){
    var kind=window._annKind||"all",q=String(window._annQ||"").toLowerCase().replace(/^\s+|\s+$/g,"");
    var items=document.querySelectorAll("#an-timeline .an-item"),vis=0;
    for(var i=0;i<items.length;i++){
      var it=items[i];
      var okK=(kind==="all"||it.getAttribute("data-k")===kind);
      var okQ=(!q||(it.getAttribute("data-s")||"").indexOf(q)>=0);
      var show=okK&&okQ;
      it.style.display=show?"":"none";if(show)vis++;
    }
    var gs=document.querySelectorAll("#an-timeline .an-year-g");
    for(var g=0;g<gs.length;g++){
      var visIn=gs[g].querySelectorAll(".an-item:not([style*='none'])").length;
      gs[g].style.display=visIn?"":"none";
    }
    var btns=document.querySelectorAll(".an-fbtn");
    for(var b=0;b<btns.length;b++){
      var on=btns[b].getAttribute("data-k")===kind;
      if(on)btns[b].classList.add("on");else btns[b].classList.remove("on");
      btns[b].setAttribute("aria-pressed",on?"true":"false");
    }
    var c=document.getElementById("an-count");if(c)c.textContent="显示 "+vis+" / "+items.length+" 条";
    var ne=document.getElementById("an-none");if(ne)ne.style.display=vis?"none":"";
    return vis;
  };
  window.hxAnnSetKind=function(k){window._annKind=k||"all";return window.hxAnnApply();};
  window.hxAnnSearch=function(v){window._annQ=String(v||"");return window.hxAnnApply();};
  window.HX=window.HX||{};window.HX.fx={version:"0.93.47",afterBars:afterBars,_barWidths:barWidths,fxScreenTransition:fxScreenTransition,scrKey:scrKey};
})();'''

# ---------- 4. CSS ----------
EXTRA_CSS = r'''<style>
/* 0.93.47「同辉」：地图连续图例、省名可读性、项目脉冲、编年史时间轴、政策卡片与封签印章 */
.mp-cont-legend{display:inline-flex;align-items:center;gap:9px;min-width:min(290px,72vw);max-width:100%;}
.mp-cl-bar{display:block;flex:1;height:10px;min-width:96px;border-radius:6px;border:1px solid rgba(39,56,75,.22);box-shadow:inset 0 1px 2px rgba(255,255,255,.35);}
.mp-cl-vals{display:inline-flex;gap:8px;font-size:11px;color:var(--ink-2);font-variant-numeric:tabular-nums;white-space:nowrap;}
.mp-cl-vals i{font-style:normal;}
#mp-layer-leg{flex-wrap:wrap;}
.mp-name:not(.pick){stroke:#F8F5EC !important;stroke-width:3.2px !important;}
.mp-cap{stroke:#F8F5EC !important;stroke-width:2.6px !important;}
.mp-name.pick{stroke:#27384B !important;}
@media (max-width:760px){
  .mp-cap{display:none;}
  .mp-name{font-size:15.5px;letter-spacing:.6px;}
}
.mp-proj .mp-proj-h{transform-box:fill-box;transform-origin:center;animation:hxProjPulse 2.6s ease-in-out infinite;}
@keyframes hxProjPulse{0%,100%{opacity:.92;}50%{opacity:1;filter:drop-shadow(0 0 3px rgba(176,58,46,.55));}}

/* 编年史：筛选条 + 左侧年代轴卡片 */
.an-body{max-width:1060px;}
.an-tools{position:sticky;top:0;z-index:4;background:linear-gradient(180deg,rgba(247,244,236,.97) 82%,rgba(247,244,236,0));padding:10px 0 12px;margin-bottom:6px;border-bottom:1px solid var(--line-2);}
.an-filters{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;}
.an-fbtn{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;border:1px solid var(--line-2);background:rgba(255,253,248,.85);color:var(--ink-2);font-size:12px;cursor:pointer;font-family:var(--sans);transition:background .15s,border-color .15s,color .15s;}
.an-fbtn i{width:7px;height:7px;border-radius:50%;display:inline-block;}
.an-fbtn:hover{border-color:rgba(39,56,75,.4);color:var(--navy);}
.an-fbtn.on{background:var(--navy);border-color:var(--navy);color:#F8F4EA;font-weight:600;}
.an-fbtn.on i{box-shadow:0 0 0 2px rgba(248,244,234,.45);}
.an-search{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.an-search input{flex:1;min-width:180px;max-width:380px;padding:6px 11px;border:1px solid var(--line-2);border-radius:7px;background:#FCFBF7;color:var(--ink);font-size:12.5px;font-family:var(--sans);}
.an-search input:focus{outline:2px solid rgba(39,56,75,.18);border-color:var(--navy);}
.an-count{font-size:12px;color:var(--ink-3);font-variant-numeric:tabular-nums;}
.an-timeline{position:relative;padding-left:2px;}
.an-year-g{display:grid;grid-template-columns:86px minmax(0,1fr);gap:14px;position:relative;padding:10px 0 4px;}
.an-year-g::before{content:"";position:absolute;left:85px;top:22px;bottom:-10px;width:1px;background:linear-gradient(180deg,rgba(39,56,75,.24),rgba(39,56,75,.1));}
.an-year-g:last-child::before{display:none;}
.an-yr{font-family:var(--serif);font-size:14px;font-weight:700;color:var(--navy);padding-top:9px;position:relative;text-align:right;padding-right:10px;font-variant-numeric:tabular-nums;}
.an-yr::after{content:"";position:absolute;right:-3px;top:15px;width:7px;height:7px;border-radius:50%;background:var(--gold,#B08A47);border:2px solid #F7F4EC;box-shadow:0 0 0 1px rgba(39,56,75,.25);}
.an-cards{display:flex;flex-direction:column;gap:8px;min-width:0;}
.an-item{background:rgba(253,251,246,.92);border:1px solid var(--line-2);border-left:3px solid var(--an-c,#27384B);border-radius:8px;padding:9px 13px 10px;box-shadow:0 1px 3px rgba(39,56,75,.04);}
.an-item-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;}
.an-pill{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;padding:1px 7px;border-radius:4px;color:var(--an-c,#27384B);background:color-mix(in srgb,var(--an-c,#27384B) 10%,transparent);border:1px solid color-mix(in srgb,var(--an-c,#27384B) 26%,transparent);}
.an-yr-btn{font-size:11px;padding:2px 8px;}
.an-txt{margin:0;font-size:13px;line-height:1.78;color:var(--ink);overflow-wrap:anywhere;}
.an-none{padding:26px 12px;text-align:center;color:var(--ink-3);font-size:13px;border:1px dashed var(--line-2);border-radius:8px;margin-top:10px;}
@media (max-width:640px){
  .an-tools{position:static;padding-top:4px;}
  .an-year-g{grid-template-columns:1fr;gap:6px;padding-top:12px;}
  .an-year-g::before{display:none;}
  .an-yr{text-align:left;padding:0 0 0 2px;font-size:13.5px;}
  .an-yr::after{display:none;}
  .an-item{padding:8px 11px;}
}

/* 政策详情：小节卡片与政策背景引文块（不改结构与交互） */
.polx-dsec{background:rgba(252,250,244,.72);border:1px solid var(--line-2);border-radius:10px;padding:12px 14px;margin-top:10px;box-shadow:0 1px 3px rgba(39,56,75,.03);}
.polx-dsec:first-child{margin-top:0;}
.polx-dsec-t{margin-bottom:9px;font-size:13.5px;}
.polx-bg{flex-direction:column;gap:4px;background:linear-gradient(90deg,rgba(140,47,36,.055),rgba(252,250,245,.35));border-left:3px solid #8C2F24;border-radius:0 8px 8px 0;padding:9px 12px;line-height:1.86;font-size:12.5px;color:var(--ink);margin-top:9px;}
.polx-bg i{width:auto;color:#8C2F24;font-weight:700;letter-spacing:.08em;font-size:11.5px;}
.polx-bg span{overflow-wrap:anywhere;}
.polx-budgetline{background:rgba(39,56,75,.045);border-radius:6px;padding:7px 10px;margin-top:8px;line-height:1.7;}
.polx-kv{gap:6px 14px;}
@media (max-width:640px){
  .polx-dsec{padding:10px 11px;border-radius:8px;}
}

/* 切屏、弹窗、肖像叠化与封签印章 */
@keyframes hxScreenIn{from{opacity:.35;transform:translateY(7px);}to{opacity:1;transform:none;}}
.hx-fx-screen{animation:hxScreenIn .32s cubic-bezier(.22,.7,.3,1) both;}
@keyframes hxModalIn{from{opacity:0;transform:translateY(8px) scale(.975);}to{opacity:1;transform:none;}}
.hx-fx-modal{animation:hxModalIn .22s cubic-bezier(.2,.75,.3,1) both;}
@keyframes hxPorIn{from{opacity:.35;transform:scale(1.02);}to{opacity:1;transform:scale(1);}}

.por-badge{left:auto !important;right:4px !important;bottom:5px !important;transform:rotate(-6deg) !important;
  font-family:var(--serif);font-style:normal;font-weight:800;font-size:9.5px;line-height:1.3;letter-spacing:.12em;
  padding:1px 4px 1px 5px;border-radius:3px;background:rgba(248,242,230,.93) !important;color:#A82B22 !important;
  border:1.5px solid #A82B22;box-shadow:0 0 0 1px rgba(168,43,34,.24) inset,0 1px 2px rgba(0,0,0,.16);pointer-events:none;}
.st-inv .por-badge{color:#27384B !important;border-color:#27384B;box-shadow:0 0 0 1px rgba(39,56,75,.24) inset,0 1px 2px rgba(0,0,0,.14);transform:rotate(4deg) !important;}
.st-jail .por-badge{color:#A82B22 !important;border-color:#A82B22;}
.st-dead .por-badge{color:#2A2D32 !important;border-color:#2A2D32;box-shadow:0 0 0 1px rgba(42,45,50,.2) inset;transform:rotate(-3deg) !important;}
.st-ret .por-badge{color:#5B4B35 !important;border-color:#7A684C;transform:rotate(0deg) !important;}

@media (prefers-reduced-motion:reduce){
  .hx-fx-banner,.hx-fx-por,.hx-fx-screen,.hx-fx-modal,.mp-proj .mp-proj-h{animation:none !important;}
  .mp-proj .mp-proj-h{filter:none !important;}
}
</style>'''

# ---------- apply to src/world/map.js ----------
src_map = read_lf(SRC_MAP)
src_map, _ = replace_fn_span(src_map, 'function mpLayerFill(', JS_MP_FILL)
src_map, _ = replace_fn_span(src_map, 'function mpLayLegend(', JS_MP_LEGEND)
# insert helpers right before mpLayerFill
assert src_map.count('/* 非经济/地形图层：') == 0
src_map = src_map.replace('function mpLayerFill(', JS_MAP_HELPERS + '\n' + 'function mpLayerFill(', 1)
write_lf(SRC_MAP, src_map)

# ---------- apply to index.html ----------
s = read_lf(IDX)
s, _ = replace_fn_span(s, 'function mpLayerFill(', JS_MP_FILL)
s, _ = replace_fn_span(s, 'function mpLayLegend(', JS_MP_LEGEND)
assert s.count('/* 非经济/地形图层：') == 0
s = s.replace('function mpLayerFill(', JS_MAP_HELPERS + '\nfunction mpLayerFill(', 1)
s, _ = replace_fn_span(s, 'function annalsHtml(', JS_ANNALS)

assert s.count(OLD_FX_SNIPPET) == 1, 'fx snippet count'
s = s.replace(OLD_FX_SNIPPET, NEW_FX_SNIPPET, 1)
assert s.count(OLD_FX_TAIL) == 1, 'fx tail count'
s = s.replace(OLD_FX_TAIL, NEW_FX_TAIL, 1)

# insert CSS after the HX.fx style block closing </style> (just before HX.fx script)
fx_pos = s.find('/* HX.fx：innerHTML')
assert fx_pos > 0
style_close = s.rfind('</style>', 0, fx_pos)
assert style_close > 0
insert_at = style_close + len('</style>')
s = s[:insert_at] + '\n' + EXTRA_CSS + s[insert_at:]

# version & build & PATCHNOTES
assert s.count('GAME_VERSION="0.93.46";') == 1
s = s.replace('GAME_VERSION="0.93.46";', 'GAME_VERSION="0.93.47";', 1)
assert s.count('GAME_BUILD="2026-12-25.01";') == 1
s = s.replace('GAME_BUILD="2026-12-25.01";', 'GAME_BUILD="2026-12-25.02";', 1)
pn_anchor = 'PATCHNOTES=[\n'
assert s.count(pn_anchor) == 1
pn_entry = '''PATCHNOTES=[
  {v:"0.93.47",name:"同辉",date:"2026-12-25",
   lead:"视听冲 A 交互与界面收口：全国地图全部数值图层改实测连续色阶与渐变图例；编年史改年代轴卡片并支持类别与关键词筛选；补齐切屏、弹窗、折线与人物档案状态封签联动。",
   groups:[
     {kind:"new",items:[
       "国家编年史改为左侧年代轴 + 分类色签卡片时间线，顶部提供类别筛选胶囊与关键词检索（纯前端过滤、保留滚动位置、不触发整页重绘），无匹配时给出空结果提示。",
       "人物档案在押、调查、已故、退休状态徽章升级为正式档案封签印章样式（朱文双线方印、右下角盖章位、微倾角度），不再遮挡面部。"
     ]},
     {kind:"tune",items:[
       "全国地图人口、资源、设施及其余全部数值图层由 4–5 档离散浅淡色块升级为按 32 省实测最低至最高归一的五锚点连续色阶，每层独立主题色相；图例改为连续渐变条并标注实测最低/中位/最高值。",
       "地图省名加米纸白描边光晕，手机端精简省会副标签避免重叠；在建工地徽记增加克制的呼吸脉冲提示。",
       "补齐切屏整页淡入微上移过渡（仅屏幕标识变化时触发，普通数据刷新不动）、弹窗入场动画（MutationObserver 自动挂载、不设关闭延迟）、趋势折线描线动画与政策详情小节卡片化/背景引文块。"
     ]}
   ]},
'''
s = s.replace(pn_anchor, pn_entry, 1)

write_crlf(IDX, s)
print('OK patch 0.93.47 written')
