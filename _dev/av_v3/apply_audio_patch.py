# -*- coding: utf-8 -*-
import re, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)

p = 'index.html'
txt = open(p, encoding='utf-8', newline='').read()

def rep_once(s, old, new, label):
    n = s.count(old)
    if n != 1:
        raise RuntimeError('replace %s expected 1 match, got %d' % (label, n))
    return s.replace(old, new, 1)

def replace_script_body(s, build_name, js_path):
    pat = re.compile(r'(<script data-build="' + re.escape(build_name) + r'">)(.*?)(</script>)', re.S)
    ms = list(pat.finditer(s))
    assert len(ms) == 1, (build_name, len(ms))
    m = ms[0]
    body_lf = open(js_path, encoding='utf-8', newline='').read().strip().replace('\r\n', '\n')
    body_crlf = body_lf.replace('\n', '\r\n')
    out = s[:m.start()] + m.group(1) + '\r\n' + body_crlf + '\r\n' + m.group(3) + s[m.end():]
    # sync src mirror with LF (existing src files use LF)
    src_p = os.path.join('src', build_name)
    if os.path.exists(src_p):
        open(src_p, 'w', encoding='utf-8', newline='').write(body_lf + '\n')
        print('synced mirror', src_p)
    return out

# 1. world/music.js & world/musicdyn.js
txt = replace_script_body(txt, 'world/music.js', '_dev/av_v3/music.js')
txt = replace_script_body(txt, 'world/musicdyn.js', '_dev/av_v3/musicdyn.js')

# 2. HX_AUDIO SFX gate & hover & enable & ending handling
txt = rep_once(txt,
    'if (!def) { warnOnce("id:" + id, "未注册的音效 id：" + id); return; }\r\n    if (!st.unlocked || st.mute) return;',
    'if (!def) { warnOnce("id:" + id, "未注册的音效 id：" + id); return; }\r\n    var _sg = (typeof window.HX_SFX_GATE === "function") ? window.HX_SFX_GATE() : { on: true, gain: 1 };\r\n    if (!_sg.on || !st.unlocked || st.mute) return;',
    'hxa play gate')
txt = rep_once(txt,
    'var vol = lin(st.db[bus] + (def.d || 0)) * st.duck[bus] * lin(st.db.master) * (opt.gain || 1);',
    'var vol = lin(st.db[bus] + (def.d || 0)) * st.duck[bus] * lin(st.db.master) * (opt.gain || 1) * _sg.gain;',
    'hxa play gain')
txt = rep_once(txt,
    'if (!window.HX_AUDIO_ENABLED || st.touch || !isHoverCapable()) return;',
    'if (window.HX_AUDIO_HOVER === false || !window.HX_AUDIO_ENABLED || st.touch || !isHoverCapable()) return;',
    'hover gate')

old_flag = 'window.HX_AUDIO_ENABLED = false;'
txt = rep_once(txt, old_flag, 'window.HX_AUDIO_ENABLED = true;\r\nwindow.HX_AUDIO_HOVER = false;', 'HX_AUDIO_ENABLED true')

old_end = ('    if(G.ended){\r\n'
           '      if(_hxaEnded !== G.ended){\r\n'
           '        _hxaEnded = G.ended;\r\n'
           '        A.musicStop(1500);\r\n'
           '        A.ending(hxaEndFamily(G.ended));\r\n'
           '      }\r\n'
           '      return;\r\n'
           '    }')
new_end = ('    if(G.ended){\r\n'
           '      if(_hxaEnded !== G.ended){ _hxaEnded = G.ended; A.ambienceStop(); }\r\n'
           '      return; /* 结局配乐由 HX.musicdyn 统一播放，不再停音乐或铺底噪 */\r\n'
           '    }\r\n'
           '    _hxaAmbKilled = false;')
txt = rep_once(txt, old_end, new_end, 'hxAudioFrame ended')

txt = rep_once(txt,
    '      var src = m[family];\r\n      if (src) loopOn(',
    '      var src = m[family];\r\n      if (window.HX_AMBIENCE === false) return;\r\n      if (src) loopOn(',
    'API.ending amb guard')

# 3. eventHtml cold-water non-loop
txt = rep_once(txt,
    'if(ev.id==="cold_water_end"){if(!G._coldWaterHeard){G._coldWaterHeard=1;HX_AUDIO.music(bgm,true);}}',
    'if(ev.id==="cold_water_end"){if(!G._coldWaterHeard){G._coldWaterHeard=1;HX_AUDIO.music(bgm,false);}}',
    'cold-water once')

# 4. poker & dice sfxPlay unified settings
n_list = txt.count('      var list = SFX_SRC[key]; if (!list || !list.length) return;')
assert n_list == 2, n_list
txt = txt.replace('      var list = SFX_SRC[key]; if (!list || !list.length) return;',
    '      var _sg = (typeof window.HX_SFX_GATE === "function") ? window.HX_SFX_GATE() : null;\r\n'
    '      if (_sg && !_sg.on) return;\r\n'
    '      var list = SFX_SRC[key]; if (!list || !list.length) return;')
txt = rep_once(txt,
    'el.volume = clamp(vol == null ? 0.7 : vol, 0, 1);',
    'el.volume = clamp((vol == null ? 0.7 : vol) * (_sg ? _sg.gain : 1), 0, 1);',
    'dice vol')
txt = rep_once(txt,
    'el.volume = Math.max(0, Math.min(1, vol == null ? 0.7 : vol));',
    'el.volume = Math.max(0, Math.min(1, (vol == null ? 0.7 : vol) * (_sg ? _sg.gain : 1)));',
    'poker vol')

# 5. Version + PATCHNOTES
txt = rep_once(txt, 'var GAME_VERSION="0.93.39";', 'var GAME_VERSION="0.93.40";', 'version bump')
pn = (
    'var PATCHNOTES=[\r\n'
    '  {v:"0.93.40",name:"共鸣",date:"2026-12-24",\r\n'
    '   lead:"配乐与音效完成整体重制并收进同一个播放器：43 首正式配乐全部上线，随场景、人物命运与结局自动切换；音乐与音效可以分开开关、分开调音量。",\r\n'
    '   groups:[\r\n'
    '     {kind:"new",items:[\r\n'
    '       "全场景配乐重制并补齐缺口：新增《议程之上》（重要会议）、《脉动之城》（经济金融与股市）、《夜灯》（深夜批阅）、《大潮》（重大历史节点）4 首场景曲；国际关系曲《前线》《警报》彻底重编曲，摆脱低频轰鸣与平铺；全部循环曲统一响度、无缝循环，消除切歌忽大忽小。",\r\n'
    '       "人物命运变奏：老领导、对头、家人、派系领袖、老教员五组人物主题各增加「命运低谷」小调版本——当人物病重、被查、落马、退休、关系破裂时自动切到变奏，好转或离开后切回常态与场景曲。",\r\n'
    '       "7 首独立结局曲与结局三阶段不中断：山河为名、功成身退、初心如愿、壮志未酬、高处寒、灯下独行、晚钟遗恨按结局类型各自成曲自然收束，不再用旧拼接曲循环；人民结局《画像之前》与《冷水》严格互斥。",\r\n'
    '       "唯一播放器与平滑交叉淡化：全游戏 BGM 收进同一个双声道槽位播放器，等功率淡入淡出、切走即停旧曲，不再出现两套音乐叠着响；对话、会议与事件弹窗时配乐自动压低，不盖人声与提示。",\r\n'
    '       "音乐、音效独立设置与 87 个真实拟音音效：新增音乐开关/音量、音效开关/音量四项独立设置（在音乐鉴赏室、存档设置面板与左下角悬浮「配乐」小坞均可调），音效启用 CC0 真实拟音素材并去掉按钮悬停发声，牌桌与骰子音效同样服从统一开关与音量。音乐鉴赏室重做，公开作曲署名与授权说明。"\r\n'
    '     ]}\r\n'
    '   ]},\r\n'
)
txt = rep_once(txt, 'var PATCHNOTES=[\r\n', pn, 'PATCHNOTES insert')

open(p, 'wb').write(txt.encode('utf-8'))
print('PATCHED index.html audio batch ok')
