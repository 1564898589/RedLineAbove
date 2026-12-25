# -*- coding: utf-8 -*-
import io

def read_lf(p):
    with io.open(p, 'r', encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')

def write_nl(p, s, crlf):
    if crlf:
        s = s.replace('\n', '\r\n')
    with io.open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)

# ---- 1. portraits.js OIL_RE + url v=4 (inline & src) ----
old_comment = '/* k01–k08 与具名 m15–m22 共 48 张已重制为统一油画风肖像（原图保留在 portraits/ 根目录） */'
new_comment = '/* 选脸库 LIB 全量 120 张（44 条人物链：m01–m22、f01–f14、k01–k08 含单档老年）均为统一 v6 油画，原图保留在 portraits/ 根目录 */'
old_re = 'var OIL_RE = /^(k0[1-8]|m(1[5-9]|2[0-2]))(_2|_3)?$/;'
new_re = 'var OIL_RE = /^(m(0[1-9]|1[0-9]|2[0-2])|f(0[1-9]|1[0-4])|k0[1-8])(_2|_3)?$/;'
old_url = 'return OIL_RE.test(s) ? "portraits/oil/" + s + ".jpg?v=3" : "portraits/" + s + ".jpg";'
new_url = 'return OIL_RE.test(s) ? "portraits/oil/" + s + ".jpg?v=4" : "portraits/" + s + ".jpg";'

# ---- 2. map pulse helpers ----
HELPERS = r'''/* 地图事件脉冲：只绑定真实「在查督办」台账（G.news.watch 中 inspected 且 status==="inspected"），无在查事项不渲染 */
function mpEvWatchCount(k){
  try{
    if(typeof G==="undefined"||!G||!G.news||!Array.isArray(G.news.watch))return 0;
    var p=regionByKey(k);if(!p||!p.n)return 0;
    var ws=G.news.watch,cnt=0;
    for(var i=0;i<ws.length;i++){
      var w=ws[i];if(!w||!w.inspected||w.status!=="inspected")continue;
      var regs=String(w.inspectRegion||"").split("、");
      if(regs.indexOf(p.n)>=0)cnt++;
    }
    return cnt;
  }catch(e){return 0;}
}
function mpEvPulseSvg(k){
  var n=mpEvWatchCount(k);if(!n)return "";
  return '<circle class="mp-ev-ring" cx="0" cy="0" r="9" data-ev="'+n+'" pointer-events="none"><title>在查督办事项 '+n+' 项</title></circle>';
}'''

PULSE_ANCHOR = 'if(p.kind==="capital"){'

EV_CSS = '''
.mp-ev-ring{fill:none;stroke:#B83227;stroke-width:1.7;pointer-events:none;transform-box:fill-box;transform-origin:center;animation:mpEvPulseRing 2.4s cubic-bezier(.2,.6,.3,1) infinite;}
@keyframes mpEvPulseRing{0%{transform:scale(.7);opacity:.92;}75%{opacity:.32;}100%{transform:scale(2.1);opacity:0;}}
@media (prefers-reduced-motion:reduce){.mp-ev-ring{animation:none !important;opacity:.62;transform:scale(1.25);}}
'''

PN_48 = '''PATCHNOTES=[
  {v:"0.93.48",name:"群像",date:"2026-12-25",
   lead:"继续冲击 A+：把选脸库 LIB 中剩余 72 张照片风立绘（含 11 条女性三档链与 6 张单档老年）全部纳入零抠像 v6 油画工艺，选脸油画从 48 张扩至 120 张全覆盖，大幅压低撞脸率；地图新增绑定真实在查督办数据的事件脉冲圈。",
   groups:[
     {kind:"new",items:[
       "选脸库油画全池化：m01–m22（含具名 m15–m22 与单档 m06–m08）、f01–f14（11 条三档链与单档 f06–f08）、k01–k08 共 44 条人物链、120 张立绘全部拥有统一 v6 流向笔触与画廊色温油画版，原照片底图仍保留在根目录。",
       "非具名随机油画人物链由 8 条扩至 36 条（30 条完整三档年龄链 + 6 张单档老年），其中女性可随机三档油画脸从 3 条增至 14 条；所有已锁定 root 的老档人物不换脸，只从照片底平滑切换为同链油画版。",
       "全国地图新增事件脉冲圈：仅当省份存在真实「在查督办」事项（督查台账 inspected 且状态在查）时在省标下显示朱砂扩散圆环，无在查事项不渲染，鼠标穿透不挡点选，reduced-motion 下转为静态细环。"
     ]}
   ]},
'''

# Apply to map files
for path, crlf in [('src/world/map.js', False), ('index.html', True)]:
    s = read_lf(path)
    assert s.count('function mpLabelSvg(') == 1
    s = s.replace('function mpLabelSvg(', HELPERS + '\nfunction mpLabelSvg(', 1)
    assert s.count(PULSE_ANCHOR) == 1
    s = s.replace(PULSE_ANCHOR, 'g.push(mpEvPulseSvg(p.k));\n  ' + PULSE_ANCHOR, 1)
    if crlf:
        assert s.count(old_comment) == 1 and s.count(old_re) == 1 and s.count(old_url) == 1
        s = s.replace(old_comment, new_comment, 1).replace(old_re, new_re, 1).replace(old_url, new_url, 1)
        assert s.count('GAME_VERSION="0.93.47";') == 1
        s = s.replace('GAME_VERSION="0.93.47";', 'GAME_VERSION="0.93.48";', 1)
        assert s.count('GAME_BUILD="2026-12-25.02";') == 1
        s = s.replace('GAME_BUILD="2026-12-25.02";', 'GAME_BUILD="2026-12-25.03";', 1)
        assert s.count('PATCHNOTES=[\n') == 1
        s = s.replace('PATCHNOTES=[\n', PN_48, 1)
        last_close = s.rfind('</style>')
        s = s[:last_close] + EV_CSS + s[last_close:]
    write_nl(path, s, crlf)

# Apply portraits.js src
ps = read_lf('src/ui/portraits.js')
assert ps.count(old_comment) == 1 and ps.count(old_re) == 1 and ps.count(old_url) == 1
ps = ps.replace(old_comment, new_comment, 1).replace(old_re, new_re, 1).replace(old_url, new_url, 1)
write_nl('src/ui/portraits.js', ps, False)

# Update hairfix ?v=3 -> ?v=4
hf = read_lf('_dev/probe-audit-hairfix.mjs')
assert hf.count('?v=3') == 3
hf = hf.replace('?v=3', '?v=4')
write_nl('_dev/probe-audit-hairfix.mjs', hf, False)

# Update portraits-v3 oilHeads check
pv = read_lf('_dev/probe-audit-portraits-v3.mjs')
old_block = '''  const oilHeads = await page.eval(`(async function(){
    var ids=[];
    for(var i=1;i<=8;i++)ids.push('k0'+i,'k0'+i+'_2','k0'+i+'_3');
    for(var j=15;j<=22;j++)ids.push('m'+j,'m'+j+'_2','m'+j+'_3');
    var bad=[];
    for(var k=0;k<ids.length;k++){
      var r=await fetch(HX.portraits.url(ids[k]),{method:'HEAD'});
      if(!r.ok)bad.push(ids[k]);
    }
    return {count:ids.length,bad:bad,urlSample:[HX.portraits.url('k01'),HX.portraits.url('m15_3'),HX.portraits.url('m06')]};
  })()`);
  ok("48 张油画肖像文件全部存在且 url() 正确分流（非油画走原目录）", oilHeads.count === 48 && oilHeads.bad.length === 0 && oilHeads.urlSample[0] === "portraits/oil/k01.jpg?v=3" && oilHeads.urlSample[1] === "portraits/oil/m15_3.jpg?v=3" && oilHeads.urlSample[2] === "portraits/m06.jpg", oilHeads);'''
new_block = '''  const oilHeads = await page.eval(`(async function(){
    var ids=HX.portraits.LIB.map(function(x){return x.id;});
    var bad=[];
    for(var k=0;k<ids.length;k++){
      var r=await fetch(HX.portraits.url(ids[k]),{method:'HEAD'});
      if(!r.ok)bad.push(ids[k]);
    }
    var nonOilUrl=HX.portraits.url('intl-beiyuan');
    var allOil=HX.portraits.LIB.every(function(x){return /^portraits\\/oil\\/.+\\.jpg\\?v=4$/.test(HX.portraits.url(x.id));});
    return {count:ids.length,bad:bad,allOil:allOil,nonOilUrl:nonOilUrl,urlSample:[HX.portraits.url('k01'),HX.portraits.url('m15_3'),HX.portraits.url('m06'),HX.portraits.url('f01_2')]};
  })()`);
  ok("选脸库全量 120 张（44 条人物链）均为油画且 HEAD 全 200，非 LIB 政要头像仍正确走原目录", oilHeads.count === 120 && oilHeads.bad.length === 0 && oilHeads.allOil && oilHeads.nonOilUrl === "portraits/intl-beiyuan.jpg" && oilHeads.urlSample[2] === "portraits/oil/m06.jpg?v=4", oilHeads);'''
assert pv.count(old_block) == 1
pv = pv.replace(old_block, new_block, 1)
write_nl('_dev/probe-audit-portraits-v3.mjs', pv, False)
print('OK 0.93.48 base patch applied')
