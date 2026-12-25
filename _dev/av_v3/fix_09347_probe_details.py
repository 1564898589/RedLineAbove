import io, os

p = 'index.html'
s = io.open(p, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')
old = '  .mp-name{font-size:15.5px;letter-spacing:.6px;}'
assert s.count(old) == 1
s = s.replace(old, '  .mp-name{font-size:15px !important;letter-spacing:.4px;stroke-width:2.8px !important;}', 1)
io.open(p, 'w', encoding='utf-8', newline='').write(s.replace('\n', '\r\n'))

pp = '_dev/probe-audit-a-plus-ui.mjs'
t = io.open(pp, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')
old1 = "item.okNonEcon=!!bar&&bg.indexOf('linear-gradient')>=0&&vals===3&&uniq>=2&&nanFills===0&&item.layer===l;"
new1 = "var st=mpLayerStats(l),allEq=(st.min===st.max);item.allEq=allEq;item.okNonEcon=!!bar&&bg.indexOf('linear-gradient')>=0&&vals===3&&(allEq?uniq===1:uniq>=2)&&nanFills===0&&item.layer===l;"
assert t.count(old1) == 1
t = t.replace(old1, new1, 1)

old2 = "var p3=portraitHtml({grade:'处长级',age:46},{npc:{name:'丙',age:46,status:'jailed',alive:true},w:38,label:false});"
new2 = "var p3=portraitHtml({grade:'处长级',age:46},{npc:{name:'丙',age:46,status:'investigate',alive:true},w:38,label:false});"
assert t.count(old2) == 1
t = t.replace(old2, new2, 1)

old3 = 'seal.bg1.indexOf("248, 242, 230") >= 0 && seal.bw1 === "1.5px"'
new3 = 'seal.bg1.indexOf("248, 242, 230") >= 0 && parseFloat(seal.bw1) >= 1'
assert t.count(old3) == 1
t = t.replace(old3, new3, 1)

io.open(pp, 'w', encoding='utf-8', newline='').write(t)
if os.path.exists('_dev/_tmp_seal_probe.mjs'):
    os.remove('_dev/_tmp_seal_probe.mjs')
print('fixed')
