# -*- coding: utf-8 -*-
import io, os, glob

def read_lf(p):
    return io.open(p, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')

def write_nl(p, s, crlf):
    if crlf:
        s = s.replace('\n', '\r\n')
    io.open(p, 'w', encoding='utf-8', newline='').write(s)

# 1. index.html <link> for bundled fonts
s = read_lf('index.html')
link_tag = '<link rel="stylesheet" href="assets/fonts/noto-serif-sc/fonts.css">'
assert s.count(link_tag) == 0
assert s.count('</head>') == 1
s = s.replace('</head>', link_tag + '\n</head>', 1)
# mention font in PATCHNOTES 0.93.48 tune item
pn_anchor = '"全国地图新增事件脉冲圈：仅当省份存在真实「在查督办」事项（督查台账 inspected 且状态在查）时在省标下显示朱砂扩散圆环，无在查事项不渲染，鼠标穿透不挡点选，reduced-motion 下转为静态细环。"'
assert s.count(pn_anchor) == 1
s = s.replace(pn_anchor, pn_anchor + ',\n       "随包内嵌 Noto Serif SC（思源宋体）标题/正文衬线字体：Google Fonts 官方未修改 unicode-range 分片本地托管（188 个 WOFF2，附 SIL OFL 1.1 许可证），覆盖游戏全部 3670 个用字，浏览器按屏幕字形按需加载本地分片，彻底消除 Windows 下宋体回退且离线/无代理均可正常加载。"', 1)
write_nl('index.html', s, True)

# 2. portraits-v3 regex escaping fix
pv = read_lf('_dev/probe-audit-portraits-v3.mjs')
old_line = "var allOil=HX.portraits.LIB.every(function(x){return /^portraits\\/oil\\/.+\\.jpg\\?v=4$/.test(HX.portraits.url(x.id));});"
# file has single backslashes inside template literal; match by finding line via substring
for line in pv.split('\n'):
    if 'var allOil=' in line:
        new_line = "    var allOil=HX.portraits.LIB.every(function(x){var u=HX.portraits.url(x.id);return u.indexOf('portraits/oil/')===0&&u.slice(-8)==='.jpg?v=4';});"
        pv = pv.replace(line, new_line, 1)
        break
else:
    raise RuntimeError('allOil line not found')
write_nl('_dev/probe-audit-portraits-v3.mjs', pv, False)

# 3. group probe fixes + font checks
gp = read_lf('_dev/probe-audit-group-0948.mjs')
gp = gp.replace("G.hxPortraitProfiles={'g48_f04':{por:'f04',root:'f04',age0:28},'g48_m06':{por:'m06',root:'m06',age0:60}};",
                "G.hxPortraitProfiles={__v:2,'g48_f04':{por:'f04',root:'f04',age0:28},'g48_m06':{por:'m06',root:'m06',age0:60}};", 1)
gp = gp.replace("return {initialRings:initialRings,seeded:nonEmptyRes,byK:byK,",
                "var evVals={};rings.forEach(function(r){var g=r.closest('.mp-lblg');if(g)evVals[g.getAttribute('data-k')]=r.getAttribute('data-ev');});\n    return {initialRings:initialRings,seeded:nonEmptyRes,byK:byK,evVals:evVals,", 1)
gp = gp.replace("pulse.seeded === 2 && pulse.k0Count === pulse.expectedK0 && pulse.pe === \"none\" && pulse.afterLayerSwitch === 2",
                "pulse.seeded === 2 && pulse.evVals && pulse.evVals[Object.keys(pulse.evVals)[0]] && Object.values(pulse.evVals).sort().join(',') === '1,2' && pulse.pe === \"none\" && pulse.afterLayerSwitch === 2", 1)
# replace assertion name to match accurate semantics (2 provinces 1 ring each carrying counts 1 and 2)
gp = gp.replace('"地图脉冲严格绑定在查督办台账（2 个在查省份出环、已办结/未立项不出环，切图层保留且 pointer-events 穿透不挡点击）"',
                '"地图脉冲严格绑定在查督办台账（2 个在查省份各出 1 环且 data-ev 分别为 1/2 项、已办结/未立项不出环，切图层保留且穿透不挡点）"', 1)

# add font network tracking right after Network.enable
gp = gp.replace('  await page.send("Network.enable");',
                '  await page.send("Network.enable");\n  const fontUrls = [];\n  page.onEvent("Network.requestWillBeSent", (p) => { const u = (p.request && p.request.url) || ""; if (/\\.woff2/.test(u)) fontUrls.push(u); });', 1)

font_check_js = r'''
  const fontInfo = await page.eval(`(async function(){
    var linkOk=Array.from(document.styleSheets).some(function(s){return s.href&&s.href.indexOf('assets/fonts/noto-serif-sc/fonts.css')>=0;});
    var r400=await document.fonts.load('400 20px "Noto Serif SC"','山河中京市编年史政策');
    var r700=await document.fonts.load('700 20px "Noto Serif SC"','群像人物');
    var c400=document.fonts.check('400 20px "Noto Serif SC"','山河');
    var c700=document.fonts.check('700 20px "Noto Serif SC"','群像');
    openScreen('map');mpSetLayer('econ');render();
    var nm=document.querySelector('.mp-name');
    var ff=nm?getComputedStyle(nm).fontFamily:'';
    return {linkOk:linkOk,l400:r400.length,l700:r700.length,c400:c400,c700:c700,ff:ff};
  })()`);
  const fontExternal = fontUrls.filter(u => !u.startsWith("http://127.0.0.1:8780/assets/fonts/noto-serif-sc/"));
  ok("本地随包 Noto Serif SC 400/700 字族成功加载生效（--serif 优先命中），woff2 全部本地托管零外部 CDN 依赖",
     fontInfo.linkOk && fontInfo.l400 > 0 && fontInfo.l700 > 0 && fontInfo.c400 && fontInfo.c700 && fontInfo.ff.indexOf("Noto Serif SC") >= 0 && fontUrls.length >= 2 && fontExternal.length === 0,
     { fontInfo: fontInfo, woffReq: fontUrls.length, ext: fontExternal.slice(0, 2) });

'''
gp = gp.replace('  ok("手机 390 地图在群像版本下无横向溢出"', font_check_js + '  await setView(1600, 1000, false);\n  ok("手机 390 地图在群像版本下无横向溢出"', 1)
# put font check before mobile viewport switch instead: simpler reorder — move inserted block before mobile section
# (The above replaced inside mobile section; let's place cleanly before setView(390...))
gp = gp.replace(font_check_js + '  await setView(1600, 1000, false);\n  ok("手机 390 地图在群像版本下无横向溢出"', '  ok("手机 390 地图在群像版本下无横向溢出"')
gp = gp.replace('  await setView(390, 844, true);\n  await page.eval("(function(){openScreen(\'map\');mpSetLayer(\'pop\');render();window.scrollTo(0,0);return 1;})()");',
                font_check_js + '  await setView(390, 844, true);\n  await page.eval("(function(){openScreen(\'map\');mpSetLayer(\'pop\');render();window.scrollTo(0,0);return 1;})()");', 1)

write_nl('_dev/probe-audit-group-0948.mjs', gp, False)

# cleanup temp font src files we created
for f in glob.glob('_dev/_font_src/*'):
    try:
        os.remove(f)
    except Exception:
        pass
try:
    os.rmdir('_dev/_font_src')
except Exception:
    pass
print('all fixes applied')
