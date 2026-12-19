/* 数据可视化层：所有图表都是内联 SVG，零依赖，跟随纸面配色 */
(function(){
  var HX=window.HX=window.HX||{};
  var _uid=0;
  function esc(x){return String(x==null?"":x).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function cl(v,a,b){return Math.max(a,Math.min(b,v));}
  function r2(n){return Math.round(n*10)/10;}
  function uid(){return "vz"+(++_uid);}

  /* 雷达图：八项属性 / 任意维度；items=[{l,v,max?}] */
  function radar(items,opt){
    opt=opt||{};
    items=(items||[]).filter(function(x){return x&&x.l;});
    if(items.length<3)return "";
    var n=items.length,W=300,H=236,cx=150,cy=114,R=68;
    var max=opt.max||100;
    var ang=function(i){return -Math.PI/2+i*2*Math.PI/n;};
    var pt=function(i,f){var a=ang(i);return [cx+Math.cos(a)*R*f,cy+Math.sin(a)*R*f];};
    var g=[];
    var gid=uid();
    g.push('<defs><radialGradient id="'+gid+'" cx="50%" cy="50%" r="60%">'
      +'<stop offset="0%" stop-color="'+(opt.fill||"#2f6f63")+'" stop-opacity=".34"/>'
      +'<stop offset="100%" stop-color="'+(opt.fill||"#2f6f63")+'" stop-opacity=".12"/></radialGradient></defs>');
    [.25,.5,.75,1].forEach(function(f){
      var ds="";
      for(var i=0;i<n;i++){var p=pt(i,f);ds+=(i?"L":"M")+r2(p[0])+","+r2(p[1]);}
      g.push('<path class="viz-rgrid'+(f===1?" out":"")+'" d="'+ds+'Z"/>');
    });
    for(var i=0;i<n;i++){
      var e=pt(i,1);
      g.push('<line class="viz-rspoke" x1="'+cx+'" y1="'+cy+'" x2="'+r2(e[0])+'" y2="'+r2(e[1])+'"/>');
    }
    var d2="";
    for(var j=0;j<n;j++){
      var v=cl((+items[j].v||0)/max,0.04,1);
      var q=pt(j,v);
      d2+=(j?"L":"M")+r2(q[0])+","+r2(q[1]);
    }
    g.push('<path class="viz-rshape" d="'+d2+'Z" fill="url(#'+gid+')" stroke="'+(opt.stroke||"#2f6f63")+'"/>');
    for(var k=0;k<n;k++){
      var vv=cl((+items[k].v||0)/max,0.04,1);
      var q2=pt(k,vv);
      g.push('<circle class="viz-rdot" cx="'+r2(q2[0])+'" cy="'+r2(q2[1])+'" r="2.6" fill="'+(opt.stroke||"#2f6f63")+'"/>');
    }
    for(var t=0;t<n;t++){
      var a=ang(t),lx=cx+Math.cos(a)*(R+16),ly=cy+Math.sin(a)*(R+16);
      var an=Math.abs(Math.cos(a))<0.25?"middle":(Math.cos(a)>0?"start":"end");
      var dy=Math.sin(a)>0.7?7:(Math.sin(a)<-0.85?-7:3);
      g.push('<text class="viz-rlbl" x="'+r2(lx)+'" y="'+r2(ly+dy)+'" text-anchor="'+an+'">'+esc(items[t].l)
        +'<tspan class="viz-rval" dx="3">'+Math.round(+items[t].v||0)+'</tspan></text>');
    }
    return '<svg class="viz-radar" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.aria||"属性雷达图")+'">'+g.join("")+'</svg>';
  }

  /* 环形数值：ring(0..100, {color, sub}) */
  function ring(v,opt){
    opt=opt||{};
    var pct=cl(+v||0,0,100),col=opt.color||"var(--pine)";
    var r=24,C=2*Math.PI*r;
    var dash=(pct/100*C).toFixed(1)+" "+C.toFixed(1);
    return '<svg class="viz-ring" viewBox="0 0 64 64" role="img" aria-label="'+esc((opt.aria||"")+" "+Math.round(pct))+'"'
      +'><circle class="viz-ring-bg" cx="32" cy="32" r="'+r+'"/>'
      +'<circle class="viz-ring-fg" cx="32" cy="32" r="'+r+'" stroke="'+col+'" stroke-dasharray="'+dash+'" transform="rotate(-90 32 32)"/>'
      +'<text class="viz-ring-num" x="32" y="37" text-anchor="middle">'+Math.round(pct)+'</text></svg>';
  }

  /* 半圆仪表盘：dial(0..100, 中心文字, {color,label}) */
  function dial(pct,valTxt,opt){
    opt=opt||{};
    var p=cl(+pct||0,0,100),col=opt.color||"var(--pine)";
    return '<div class="viz-dial"><svg viewBox="0 0 120 70" role="img" aria-label="'+esc((opt.label||"")+" "+valTxt)+'">'
      +'<path class="viz-dial-bg" d="M18,60 A42,42 0 0 1 102,60"/>'
      +'<path class="viz-dial-fg" d="M18,60 A42,42 0 0 1 102,60" pathLength="100" stroke="'+col+'" stroke-dasharray="'+p.toFixed(1)+' 100"/>'
      +'<text class="viz-dial-val" x="60" y="53" text-anchor="middle">'+esc(valTxt)+'</text>'
      +'</svg><div class="viz-dial-l">'+esc(opt.label||"")+'</div></div>';
  }

  /* 迷你折线：spark([12,40,35...], {color}) */
  function spark(vals,opt){
    opt=opt||{};
    vals=(vals||[]).map(function(x){return +x||0;});
    if(vals.length<2)return "";
    var W=130,H=36,pad=4;
    var mn=Math.min.apply(null,vals),mx=Math.max.apply(null,vals);
    if(mx-mn<1){mx=mn+1;}
    var xy=function(i,v){
      return [pad+i*(W-pad*2)/(vals.length-1),H-pad-(v-mn)/(mx-mn)*(H-pad*2)];
    };
    var line="",area="",last=null;
    vals.forEach(function(v,i){
      var p=xy(i,v);last=p;
      line+=(i?"L":"M")+r2(p[0])+","+r2(p[1]);
      area+=(i?"L":"M")+r2(p[0])+","+r2(p[1]);
    });
    var first=xy(0,vals[0]);
    area+="L"+r2(last[0])+","+(H-pad)+"L"+r2(first[0])+","+(H-pad)+"Z";
    var col=opt.color||"var(--pine)";
    var gid=uid();
    return '<svg class="viz-spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="走势">'
      +'<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1">'
      +'<stop offset="0%" stop-color="'+col+'" stop-opacity=".28"/><stop offset="100%" stop-color="'+col+'" stop-opacity="0"/></linearGradient></defs>'
      +'<path class="viz-spark-a" d="'+area+'" fill="url(#'+gid+')"/>'
      +'<path class="viz-spark-l" d="'+line+'" stroke="'+col+'"/>'
      +'<circle cx="'+r2(last[0])+'" cy="'+r2(last[1])+'" r="2.2" fill="'+col+'"/></svg>';
  }

  /* 横向排名条：items=[{l,v,txt,on}] */
  function rankBars(items,opt){
    opt=opt||{};
    items=items||[];
    if(!items.length)return "";
    var mx=Math.max.apply(null,items.map(function(x){return +x.v||0;}))||1;
    var cols=opt.cols||1,per=Math.ceil(items.length/cols);
    var colsHtml=[];
    for(var c=0;c<cols;c++){
      var rows=items.slice(c*per,(c+1)*per).map(function(it){
        var pct=cl((+it.v||0)/mx*100,2,100);
        return '<div class="viz-brow'+(it.on?" on":"")+'" title="'+esc(it.tip||it.l)+'">'
          +'<span class="viz-brk">'+(it.i||"")+'</span>'
          +'<span class="viz-brn">'+esc(it.l)+'</span>'
          +'<span class="viz-brtrack"><i style="width:'+pct.toFixed(1)+'%'+(it.on?";background:var(--seal)":"")+'"></i></span>'
          +'<span class="viz-brv">'+esc(it.txt||it.v)+'</span></div>';
      }).join("");
      colsHtml.push('<div class="viz-bcol">'+rows+'</div>');
    }
    return '<div class="viz-bars'+(cols>1?" cols"+cols:"")+'">'+colsHtml.join("")+'</div>';
  }

  function provRankHtml(hk){
    if(typeof MAP_REGIONS==="undefined"||typeof regionGdp!=="function")return "";
    var arr=MAP_REGIONS.slice().sort(function(a,b){return regionGdp(b.k)-regionGdp(a.k);});
    var items=arr.map(function(p,i){
      var bd=(typeof regionBand==="function")?regionBand(p.k):{n:""};
      return {i:i+1,l:p.n,v:regionGdp(p.k),txt:(typeof fmtGdp==="function"?fmtGdp(regionGdp(p.k)):""),
        on:p.k===hk,tip:"全国第 "+(i+1)+" 名 · "+bd.n+" · "+p.n};
    });
    return '<div class="viz-worldrank"><div class="viz-ttl">各省经济总量排行 <em>按设定 GDP 排序，报到省份标红</em></div>'
      +rankBars(items,{cols:2})+'</div>';
  }

  function recordTrend(G){
    if(!G||!G.stats)return;
    if(!Array.isArray(G.statTrend))G.statTrend=[];
    var keys=(typeof BARS!=="undefined"?BARS:[]).map(function(b){return b.k;});
    if(!keys.length)keys=["health","integrity","competence","achievement","trust","popularity","peers","family"];
    var lkeys=(typeof LOCAL_BARS!=="undefined"?LOCAL_BARS:[]).map(function(b){return b.k;});
    var st={},lo={};
    keys.forEach(function(k){st[k]=Math.round((+G.stats[k]||0)*10)/10;});
    lkeys.forEach(function(k){lo[k]=Math.round((+((G.local||{})[k])||0)*10)/10;});
    var snap={y:G.year,m:G.month,e:Math.round(+G.energy||0),s:st,l:lo};
    var last=G.statTrend[G.statTrend.length-1];
    if(last&&last.y===snap.y&&last.m===snap.m)G.statTrend[G.statTrend.length-1]=snap;
    else G.statTrend.push(snap);
    if(G.statTrend.length>24)G.statTrend=G.statTrend.slice(-24);
  }

  function trendRow(G){
    var tr=(G&&G.statTrend)||[];
    if(tr.length<2)return "";
    var S=function(k){return tr.map(function(x){return x.s&&x.s[k]||0;});};
    var items=[
      {l:"政绩",k:"achievement",c:"var(--seal)"},
      {l:"能力",k:"competence",c:"var(--pine)"},
      {l:"信任",k:"trust",c:"var(--gold)"},
      {l:"精力",k:"energy",c:"#4f7d8c"}
    ];
    var html=items.map(function(it){
      var vals=it.k==="energy"?tr.map(function(x){return Math.max(0,+x.e||0);}):S(it.k);
      var cur=Math.round(vals[vals.length-1]);
      return '<div class="viz-tr"><div class="viz-tr-h"><span>'+it.l+'</span><b>'+cur+'</b></div>'
        +spark(vals,{color:it.c})+'</div>';
    }).join("");
    return '<div class="viz-trends"><div class="viz-ttl">月度走势 <em>最近 '+tr.length+' 个月</em></div>'+html+'</div>';
  }

  HX.viz={
    radar:radar,ring:ring,dial:dial,spark:spark,rankBars:rankBars,
    provRankHtml:provRankHtml,recordTrend:recordTrend,trendRow:trendRow
  };
})();
