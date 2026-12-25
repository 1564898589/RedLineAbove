import io

p = 'index.html'
s = io.open(p, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')

old_css = '.mp-name:not(.pick){stroke:#F8F5EC !important;stroke-width:3.2px !important;}\n.mp-cap{stroke:#F8F5EC !important;stroke-width:2.6px !important;}'
new_css = '''.mp-name:not(.pick){fill:#223140 !important;stroke:#F8F5EC !important;stroke-width:3px !important;}
.mp-cap{fill:#243447 !important;stroke:#F8F5EC !important;stroke-width:2.6px !important;}
.map-svg[data-layer]:not([data-layer="terrain"]):not([data-layer="econ"]) .mp-reg{fill-opacity:.80;}
.map-svg[data-layer]:not([data-layer="terrain"]):not([data-layer="econ"]) .mp-reg:hover{fill-opacity:.88;}'''
assert s.count(old_css) == 1
s = s.replace(old_css, new_css, 1)

# annals kind normalization (data-k & pill must use known ANNALS_KINDS keys)
old_js = """        var col=kindCls[e.k]||"#27384B", kl=ANNALS_KINDS[e.k]||"事";
        var s=(e.t+" "+y+" "+kl+" "+(e.k||"")).toLowerCase();
        return '<article class="an-item" data-k="'+esc(e.k||"")+'" data-s="'+esc(s)+'" style="--an-c:'+col+'">'"""
new_js = """        var kk=ANNALS_KINDS[e.k]?e.k:"pol",col=kindCls[kk]||"#27384B", kl=ANNALS_KINDS[kk];
        var s=(e.t+" "+y+" "+kl+" "+kk).toLowerCase();
        return '<article class="an-item" data-k="'+esc(kk)+'" data-s="'+esc(s)+'" style="--an-c:'+col+'">'"""
assert s.count(old_js) == 1
s = s.replace(old_js, new_js, 1)

io.open(p, 'w', encoding='utf-8', newline='').write(s.replace('\n', '\r\n'))
print('ok map ink + fill opacity + annals kk')
