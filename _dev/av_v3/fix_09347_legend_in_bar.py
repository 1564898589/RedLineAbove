import io

def read_lf(p):
    return io.open(p, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')

def write_lf(p, t):
    io.open(p, 'w', encoding='utf-8', newline='').write(t)

def write_crlf(p, t):
    io.open(p, 'w', encoding='utf-8', newline='').write(t.replace('\n', '\r\n'))

old_bar_tail = """    +'<span class="mp-lay-note" id="mp-layer-note">'+esc(mpLayerNote(_mpLayer))+'</span>'
    +'</div>'
    +'<div class="mp-lay-leg" id="mp-layer-leg"'+(leg0?'':' style="display:none"')+'>'+leg0+'</div>';"""
new_bar_tail = """    +'<span class="mp-lay-note" id="mp-layer-note">'+esc(mpLayerNote(_mpLayer))+'</span>'
    +'<div class="mp-lay-leg" id="mp-layer-leg"'+(leg0?'':' style="display:none"')+'>'+leg0+'</div>'
    +'</div>';"""

for path, is_idx in [('index.html', True), ('src/world/map.js', False)]:
    t = read_lf(path)
    c = t.count(old_bar_tail)
    print(path, 'mpBarHtml tail count=', c)
    assert c == 1
    t = t.replace(old_bar_tail, new_bar_tail, 1)
    if is_idx:
        css_anchor = '#mp-layer-leg{flex-wrap:wrap;}'
        assert t.count(css_anchor) == 1
        t = t.replace(css_anchor, css_anchor + '\n.mp-bar > .mp-lay-leg{flex-basis:100%;margin:2px 0 0;padding-top:5px;border-top:1px dashed var(--line-2);}\n.mp-bar .mp-cont-legend{min-width:min(300px,62vw);}', 1)
        write_crlf(path, t)
    else:
        write_lf(path, t)

# update UI probe: visibility occlusion assertion + policy detail screenshot
pp = '_dev/probe-audit-a-plus-ui.mjs'
t = read_lf(pp)
old_check = "var bg=bar?getComputedStyle(bar).backgroundImage:'';"
new_check = """var bg=bar?getComputedStyle(bar).backgroundImage:'';
      var occluded=true;
      if(bar){var br=bar.getBoundingClientRect(),hit=document.elementFromPoint(br.left+br.width/2,br.top+br.height/2);occluded=!(hit&&(hit===bar||bar.contains(hit)||hit.classList.contains('mp-cl-bar')));itemOccluded=occluded;}"""
# itemOccluded variable declared cleanly per item
assert t.count(old_check) == 1
t = t.replace(old_check, "var bg=bar?getComputedStyle(bar).backgroundImage:'';\n      var itemOccluded=true;if(bar){var br=bar.getBoundingClientRect(),hit=document.elementFromPoint(br.left+br.width/2,br.top+br.height/2);itemOccluded=!(hit&&(hit===bar||bar.contains(hit)));}", 1)
t = t.replace("txt:leg?leg.textContent:''};", "txt:leg?leg.textContent:'',occluded:itemOccluded};", 1)
old_ok = "(allEq?uniq===1:uniq>=2)&&nanFills===0&&item.layer===l;"
new_ok = "(allEq?uniq===1:uniq>=2)&&nanFills===0&&item.layer===l&&!item.occluded;"
assert t.count(old_ok) == 1
t = t.replace(old_ok, new_ok, 1)
t = t.replace("ok(\"19 个图层全部可切且 17 个非 econ/terrain 数值图层均为 32 省实测连续色阶 + 渐变图例条与 3 个实测刻度\"",
              "ok(\"19 个图层全部可切且 17 个非 econ/terrain 数值图层均为 32 省实测连续色阶 + 不被遮挡的渐变图例条与 3 个实测刻度\"", 1)

old_pol_shot = '  await page.shot("_dev/视听审计/v47_policy_desktop.png");'
new_pol_shot = old_pol_shot + '''
  await page.eval("(function(){var d=document.querySelector('.polx-dsec');if(d)d.scrollIntoView({block:'center'});return 1;})()");
  await sleep(300);
  await page.shot("_dev/视听审计/v47_policy_detail_desktop.png");
  await page.eval("(function(){window.scrollTo(0,0);return 1;})()");'''
assert t.count(old_pol_shot) == 1
t = t.replace(old_pol_shot, new_pol_shot, 1)
write_lf(pp, t)
print('done')
