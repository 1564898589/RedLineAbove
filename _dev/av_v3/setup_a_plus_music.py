import io

# 1. clean tracks_a_plus.py
p = '_dev/music_src/tracks_a_plus.py'
s = io.open(p, encoding='utf-8').read()
s = s.replace("        ch = [x - (spec['tonic'] - rel) for x in chord(tonic - 12 + rel, q)]  # 相对 tonic 的音高偏移\n        # 相对 tonic 的音高偏移", "        ch_abs = chord(tonic - 12 + rel, q)")
s = s.replace("        ch = [x - (spec['tonic'] - rel) for x in chord(tonic - 12 + rel, q)]  # 相对 tonic 的音高偏移", "        ch_abs = chord(tonic - 12 + rel, q)")
s = s.replace("        ch_norm = sorted(list(set([(c % 12) for c in ch])))", "        ch_norm = sorted(list(set([(c % 12) for c in ch_abs])))")
s = s.replace("        m.add(t0 + b * beat, m and mm and (mm + shift), dur, vel=vel, **kw) if False else None\n", "")
s = s.replace("""# 为 28 国生成 track_c_<id> 函数
def _make_country_fn(sp):
    def _fn():
        _build_theme_from_spec(sp)
        return _LAST_MIX[0]
    return _fn

# 由于本模块被 patch_modules 替换 Mix 后函数仍调用全局 Mix，直接返回 Mix(...) 实例：
def _make_country_fn_clean(sp):""", """def _make_country_fn_clean(sp):""")
assert 'ch_abs = chord(tonic - 12 + rel, q)' in s and 'if False else None' not in s and '_LAST_MIX' not in s
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)

# 2. patch sf_render.py patch_modules module list
sp_path = '_dev/music_src/sf_render.py'
t = io.open(sp_path, encoding='utf-8').read()
old_if = "if m in ('common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_v3'):"
new_if = "if m in ('common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_a_plus', 'tracks_v3'):"
old_for = "for mn in ['common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_v3']:"
new_for = "for mn in ['common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_a_plus', 'tracks_v3']:"
assert t.count(old_if) == 1 and t.count(old_for) == 1
t = t.replace(old_if, new_if, 1).replace(old_for, new_for, 1)
io.open(sp_path, 'w', encoding='utf-8', newline='\n').write(t)

# 3. tracks_v3.py REG.update
v3p = '_dev/music_src/tracks_v3.py'
v3 = io.open(v3p, encoding='utf-8').read()
anchor = "    'luomu-regret': ('tracks_v3', 'track_luomu_regret', '晚钟遗恨', False),\n}"
assert v3.count(anchor) == 1
v3 = v3.replace(anchor, anchor + "\n\nimport tracks_a_plus as _ta_plus\nREG.update(_ta_plus.REG_EXTRA)\n", 1)
io.open(v3p, 'w', encoding='utf-8', newline='\n').write(v3)
print('music module wiring done')
