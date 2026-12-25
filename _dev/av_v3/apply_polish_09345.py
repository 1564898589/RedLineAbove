# -*- coding: utf-8 -*-
# 一次性补丁（已执行勿重跑）：0.93.45 焕彩 —— 地图经济连续色阶、横幅保头与变更淡入、手机音乐浮标防遮挡
import io

HELPERS = '''/* 地图经济连续五锚点色阶（仅控制地图填色，不改 GEO_BANDS 入局难度分档口径）：
   陶土暖赭（低）→ 暖沙 → 艾绿 → 青碧 → 深黛绿（富），避免半数省份挤在同一浅米色块。 */
var MP_ECON_RAMP=[
  {v:0.55,c:"#C98A63"},{v:0.85,c:"#E2CBA4"},{v:1.08,c:"#A4C3A6"},{v:1.35,c:"#5E9B82"},{v:1.75,c:"#2C6E5B"}
];
function mpHexRgb(h){
  h=String(h||"").replace("#","");
  if(h.length===3)h=h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
  var n=parseInt(h,16)||0;
  return [(n>>16)&255,(n>>8)&255,n&255];
}
function mpRampAt(stops,v){
  v=Number(v);
  if(!isFinite(v))v=stops[0].v;
  if(v<=stops[0].v)return stops[0].c;
  if(v>=stops[stops.length-1].v)return stops[stops.length-1].c;
  for(var i=0;i<stops.length-1;i++){
    var a=stops[i],b=stops[i+1];
    if(v<=b.v){
      var t=(v-a.v)/(b.v-a.v||1),ca=mpHexRgb(a.c),cb=mpHexRgb(b.c),out=[];
      for(var k=0;k<3;k++)out.push(Math.round(ca[k]+(cb[k]-ca[k])*t));
      return "rgb("+out[0]+","+out[1]+","+out[2]+")";
    }
  }
  return stops[stops.length-1].c;
}
function mpLayerFill(k,layer){'''

OLD_LEGEND = '''  if(layer==="econ"){
    try{
      (GEO_BANDS||[]).slice().reverse().forEach(function(b){if(b)arr.push({c:b.c,t:b.n});});
    }catch(e){}
  } else if(layer==="pop"){'''
NEW_LEGEND = '''  if(layer==="econ"){
    var econLbl=["0.55 低","0.85","1.08 均","1.35","1.75 高"];
    for(var ei=0;ei<MP_ECON_RAMP.length;ei++)arr.push({c:MP_ECON_RAMP[ei].c,t:econLbl[ei]||String(MP_ECON_RAMP[ei].v)});
  } else if(layer==="pop"){'''

OLD_NOTE = '''  if(layer==="econ")return "底色 = 富裕分档 · 全国 GDP "+fmtGdp(nationalGdpLive());'''
NEW_NOTE = '''  if(layer==="econ")return "底色 = 经济指数连续色阶（陶土低 → 黛绿高，标签为指数锚点）· 全国 GDP "+fmtGdp(nationalGdpLive());'''

def patch_map_text(txt):
    anchors = [
        ('if(layer==="econ")return regionBand(k).c;', 'if(layer==="econ")return mpRampAt(MP_ECON_RAMP,homeEconIndex(k));'),
        ('function mpLayerFill(k,layer){', HELPERS),
        (OLD_LEGEND, NEW_LEGEND),
        (OLD_NOTE, NEW_NOTE),
    ]
    for a, b in anchors:
        n = txt.count(a)
        if n != 1:
            raise RuntimeError("map anchor count %d: %s" % (n, a[:48]))
        txt = txt.replace(a, b, 1)
    return txt

# 1) src/world/map.js
sp = "src/world/map.js"
with io.open(sp, "r", encoding="utf-8", newline="") as f:
    sraw = f.read()
s_crlf = "\r\n" in sraw
st = sraw.replace("\r\n", "\n")
st2 = patch_map_text(st)
if s_crlf:
    st2 = st2.replace("\n", "\r\n")
with io.open(sp, "w", encoding="utf-8", newline="") as f:
    f.write(st2)

# 2) index.html
hp = "index.html"
with io.open(hp, "r", encoding="utf-8", newline="") as f:
    hraw = f.read()
ht = hraw.replace("\r\n", "\n")
start_tag = '<script data-build="world/map.js">'
si = ht.index(start_tag)
ei = ht.index("</script>", si)
ht = ht[:si] + patch_map_text(ht[si:ei]) + ht[ei:]

assert 'GAME_VERSION="0.93.44";' in ht
ht = ht.replace('GAME_VERSION="0.93.44";', 'GAME_VERSION="0.93.45";', 1)
assert 'GAME_BUILD="2026-12-24.86";' in ht
ht = ht.replace('GAME_BUILD="2026-12-24.86";', 'GAME_BUILD="2026-12-24.87";', 1)

pn_anchor = 'var PATCHNOTES=[\n  {v:"0.93.44",name:"正音"'
assert pn_anchor in ht
new_pn = '''var PATCHNOTES=[
  {v:"0.93.45",name:"焕彩",date:"2026-12-24",
   lead:"针对二次审计中仍为 C 级的地图色阶与交互过渡做专项补强：全国地图经济底色改为连续色阶不再半张图一片浅米；横幅不再切掉人物头顶；换场景与换像有了柔和平滑过渡。",
   groups:[
     {kind:"new",items:[
       "全国地图经济图层改连续五锚点色阶（陶土低→暖沙→艾绿→青碧→深黛绿），相邻省份可平滑区分，图例色块与锚点完全对应；原「富庶/平稳/欠发达/贫困」分档标签与入局难度口径保持不变，非地形图层色块清晰度同步提升。"
     ]},
     {kind:"tune",items:[
       "场景横幅高度改为随视口自适应（约 184–226px）并将裁切焦点上移至人物头肩区域（26%），改善原 170px 扁条裁掉头顶的问题。",
       "新增「真变更才动」过渡层：仅当横幅图片或人物肖像 src 实际变化时才播柔和淡入（重绘同一画面不反复闪），音乐鉴赏室进度条平滑推进，按钮增加轻量按压回弹反馈；尊重系统「减少动态效果」设置。",
       "手机端左下角音乐浮标收拢为 34px 圆形播放指示钮（点开仍是完整音乐与音效设置弹层），不再遮挡行动卡片说明文字。"
     ]}
   ]},
  {v:"0.93.44",name:"正音"'''
ht = ht.replace(pn_anchor, new_pn, 1)

# 末位样式与过渡脚本（放在 hx-art-direction-v2 之后、最后一个 </body> 前）
extra_block = '''
<style id="hx-polish-09345">
/* 地图非地形图层：色阶可读性与清晰政区边界 */
.map-svg[data-layer]:not([data-layer="terrain"]) .mp-reg{fill-opacity:.64;stroke:rgba(31,45,58,.30);stroke-width:1;transition:fill .25s ease,fill-opacity .15s ease,filter .15s;}
.map-svg[data-layer]:not([data-layer="terrain"]) .mp-reg:hover{fill-opacity:.80;}
/* 场景横幅：高度自适应 + 保头焦点 + 真变更淡入 */
.hxa-banner{height:clamp(184px,21vw,226px);}
.hxa-banner .hxa-img,.hxa-banner>img{object-position:center 26%;}
@keyframes hxBannerIn{from{opacity:0;transform:scale(1.022);}to{opacity:1;transform:scale(1);}}
@keyframes hxPorIn{from{opacity:.2;}to{opacity:1;}}
.hx-fx-banner{animation:hxBannerIn .48s cubic-bezier(.2,.7,.3,1) both;}
.hx-fx-por{animation:hxPorIn .36s ease-out both;}
/* 音乐进度平滑与按钮按压反馈 */
[data-mus-progress]{transition:width .28s linear;}
.btn,.mx-mini,.mx-tg,.fac-chip,.mp-lay{transition:transform .12s ease,background-color .15s ease,border-color .15s ease,color .15s ease;}
.btn:active,.mx-mini:active,.mx-tg:active,.mp-lay:active{transform:translateY(1px);}
/* 手机音乐坞收成小圆钮，不再遮挡卡片正文（点开仍是完整设置弹层） */
@media (max-width:760px){
  .mx-dock{left:10px;bottom:68px;}
  .mx-dock-btn{padding:0;width:34px;height:34px;justify-content:center;border-radius:50%;background:rgba(248,245,237,.94);box-shadow:0 2px 10px rgba(20,26,34,.18);}
  .mx-dock-name{display:none;}
  .mx-dock-dot{width:10px;height:10px;}
  .mx-dock-pop{left:0;bottom:44px;max-width:calc(100vw - 20px);}
}
@media (prefers-reduced-motion:reduce){
  .hx-fx-banner,.hx-fx-por{animation:none!important;}
}
</style>
<script>
/* HX.fx：innerHTML 重绘环境下只在内容真变更时加过渡类（避免每次 render 全屏乱闪） */
(function(){
  if(typeof window.render!=="function"||window.__hxFxWrapped)return;
  window.__hxFxWrapped=true;
  var origRender=window.render;
  function portraitSrcs(){
    var list=document.querySelectorAll(".por-ph img.por-img,.att-por img,.net-face-img"),out=[];
    for(var i=0;i<list.length&&i<80;i++)out.push(list[i].getAttribute("src")||"");
    out.n=list.length;return out;
  }
  function bannerSrc(){
    var b=document.querySelector(".hxa-banner .hxa-img,.hxa-banner>img");
    return b?(b.getAttribute("src")||""):"";
  }
  window.render=function(){
    var b0=bannerSrc(),p0=portraitSrcs();
    var r=origRender.apply(this,arguments);
    try{
      var b1=document.querySelector(".hxa-banner .hxa-img,.hxa-banner>img"),s1=b1?(b1.getAttribute("src")||""):"";
      if(b1&&s1&&s1!==b0)b1.classList.add("hx-fx-banner");
      var p1=portraitSrcs();
      for(var i=0;i<p1.length&&i<p0.n&&i<80;i++){
        if(p1[i]&&p1[i]!==p0[i]){
          p1n=listElAt(i);if(p1n)p1n.classList.add("hx-fx-por");
        }
      }
    }catch(e){}
    return r;
  };
  function listElAt(i){
    var list=document.querySelectorAll(".por-ph img.por-img,.att-por img,.net-face-img");
    return list[i]||null;
  }
  window.HX=window.HX||{};window.HX.fx={version:"0.93.45"};
})();
</script>'''

bt = ht.rfind("</body>")
assert bt > 0
ht = ht[:bt] + extra_block + "\n" + ht[bt:]

with io.open(hp, "w", encoding="utf-8", newline="") as f:
    f.write(ht.replace("\n", "\r\n"))
print("OK applied 0.93.45 polish patch (map continuous ramp, fx transitions, banner headroom, mobile dock)")
