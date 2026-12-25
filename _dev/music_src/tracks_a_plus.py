# -*- coding: utf-8 -*-
"""冲 A 专项新增谱面（GeneralUser GS 采样离线渲染）：

1. 28 首缺失外国专属主题 c-<countryId>（覆盖 var COUNTRIES 全部 33 个外国，加上本国 c-donglan 实现 100% 覆盖）；
   每国独立调式音阶、速度、主奏/对答乐器组合、和声进行与由和弦锚点+轮廓线生成的独有 4 小节动机。
2. crisis-front《风暴前线》：国内危机/纪律检查事件专属配乐，与派系曲《暗流》彻底分离。
3. 8 段核心场景曲 B 段呼应变奏（bpart-*）：与原曲同调同 BPM，供拼接为 A+B 加长无缝母带，消除单曲循环疲劳。

本模块由 sf_render.patch_modules() 重载并替换 Mix/乐器函数为事件收集器后执行。
"""
import math
from common import *

# 音阶音程表（相对主音半音数）
SCALES = {
    'major': [0, 2, 4, 5, 7, 9, 11],
    'pent_maj': [0, 2, 4, 7, 9],
    'pent_min': [0, 3, 5, 7, 10],
    'minor': [0, 2, 3, 5, 7, 8, 10],
    'dorian': [0, 2, 3, 5, 7, 9, 10],
    'phryg_dom': [0, 1, 4, 5, 7, 8, 10],
    'lydian': [0, 2, 4, 6, 7, 9, 11],
    'mixolyd': [0, 2, 4, 5, 7, 9, 10],
    'harm_min': [0, 2, 3, 5, 7, 8, 11],
}

# 每国 28 首配置：
# id, title, tonic(MIDI 主音，旋律基准在 tonic+12), scale, bpm, bars(32), lead(fn,kind), lead2(fn,kind),
# arp(pluck kind), pad_kind, prog4(4小节和弦根音相对主音级数半音偏移与性质), motif_shape(轮廓), perc(风格), wet, ls_db, seed
C28_SPECS = [
    # --- 中洲与周边 ---
    dict(id='tieling', title='铁岭汗国', tonic=45, scale='dorian', bpm=88, lead=('erhu', None), lead2=('strings', 'cello'),
         arp='guzheng', pad='cello', prog4=[(0, 'min7'), (5, 'min7'), (7, 'maj'), (0, 'min7')],
         motif='arch', perc='war', wet=0.34, ls_db=-3.5, seed=4101),
    dict(id='cuizhou', title='翠洲联盟', tonic=50, scale='pent_maj', bpm=82, lead=('dizi', 'dizi'), lead2=('clarinet', None),
         arp='harp', pad='viola', prog4=[(0, 'maj'), (7, 'maj'), (9, 'min7'), (5, 'maj')],
         motif='wave', perc='soft', wet=0.28, ls_db=-3.0, seed=4202),
    dict(id='yinshan', title='银杉王国', tonic=48, scale='lydian', bpm=72, lead=('clarinet', None), lead2=('strings', 'viola'),
         arp='harp', pad='viola', prog4=[(0, 'maj7'), (2, 'maj'), (5, 'maj'), (4, 'min7')],
         motif='cascade', perc='soft', wet=0.36, ls_db=-3.0, seed=4303),
    dict(id='shuangyuan', title='霜原公国', tonic=44, scale='minor', bpm=64, lead=('piano', None), lead2=('strings', 'viola'),
         arp='harp', pad='viola', prog4=[(0, 'min'), (8, 'maj'), (3, 'maj'), (7, 'min')],
         motif='lament', perc='sparse', wet=0.42, ls_db=-2.5, seed=4404),
    dict(id='baijing', title='白鲸自治领', tonic=41, scale='dorian', bpm=78, lead=('brass', 'horn'), lead2=('accordion', None),
         arp='harp', pad='cello', prog4=[(0, 'min7'), (7, 'min7'), (5, 'maj7'), (10, 'maj')],
         motif='swell', perc='sea', wet=0.40, ls_db=-3.5, seed=4505),
    dict(id='yuntai', title='云台城邦', tonic=52, scale='lydian', bpm=96, lead=('marimba', None), lead2=('dizi', 'dizi'),
         arp='yangqin', pad='viola', prog4=[(0, 'maj7'), (2, 'maj'), (5, 'maj7'), (7, 'sus4')],
         motif='stepup', perc='light', wet=0.25, ls_db=-3.5, seed=4606),
    dict(id='nanyu', title='南屿群岛国', tonic=48, scale='pent_maj', bpm=104, lead=('marimba', None), lead2=('pluck', 'guitar'),
         arp='guitar', pad='viola', prog4=[(0, 'maj'), (7, 'maj'), (5, 'maj'), (7, 'maj')],
         motif='bounce', perc='tropical', wet=0.24, ls_db=-4.0, seed=4707),
    dict(id='cangwu', title='苍梧共和国', tonic=46, scale='pent_min', bpm=74, lead=('dizi', 'xiao'), lead2=('erhu', None),
         arp='yangqin', pad='cello', prog4=[(0, 'min'), (8, 'maj'), (7, 'min'), (3, 'maj')],
         motif='call', perc='soft', wet=0.38, ls_db=-3.5, seed=4808),
    dict(id='hanhai', title='瀚海汗国', tonic=42, scale='phryg_dom', bpm=92, lead=('erhu', None), lead2=('clarinet', None),
         arp='oud', pad='cello', prog4=[(0, 'maj'), (1, 'maj'), (7, 'min'), (0, 'maj')],
         motif='arabesque', perc='frame', wet=0.32, ls_db=-4.0, seed=4909),
    dict(id='jinchuan', title='金川共和国', tonic=47, scale='mixolyd', bpm=100, lead=('brass', 'trumpet'), lead2=('piano', None),
         arp='guitar', pad='viola', prog4=[(0, 'maj'), (7, 'maj'), (10, 'maj'), (5, 'maj')],
         motif='fanfare', perc='march', wet=0.26, ls_db=-4.5, seed=5010),
    dict(id='songling', title='松陵共和国', tonic=50, scale='pent_min', bpm=76, lead=('erhu', None), lead2=('pluck', 'yangqin'),
         arp='yangqin', pad='cello', prog4=[(0, 'min'), (5, 'min'), (8, 'maj'), (7, 'sus4')],
         motif='lyrical', perc='soft', wet=0.35, ls_db=-3.5, seed=5111),
    dict(id='bingjiao', title='冰岬共和国', tonic=43, scale='harm_min', bpm=60, lead=('bell', None), lead2=('strings', 'viola'),
         arp='harp', pad='cello', prog4=[(0, 'min'), (5, 'min'), (8, 'maj'), (7, 'maj')],
         motif='glacier', perc='sparse', wet=0.48, ls_db=-2.5, seed=5212),
    # --- 西陆与北境 ---
    dict(id='aiselan', title='艾瑟兰王国', tonic=55, scale='major', bpm=88, lead=('brass', 'horn'), lead2=('piano', None),
         arp='harp', pad='viola', prog4=[(0, 'maj'), (5, 'maj'), (9, 'min'), (7, 'dom7')],
         motif='royal', perc='march_soft', wet=0.34, ls_db=-3.5, seed=5313),
    dict(id='luojia', title='洛迦共和国', tonic=52, scale='harm_min', bpm=106, lead=('accordion', None), lead2=('clarinet', None),
         arp='guitar', pad='viola', prog4=[(0, 'min'), (8, 'maj'), (5, 'min'), (7, 'dom7')],
         motif='tarantella', perc='med', wet=0.26, ls_db=-4.0, seed=5414),
    dict(id='yinhai', title='银海王国', tonic=47, scale='dorian', bpm=70, lead=('dizi', 'xiao'), lead2=('clarinet', None),
         arp='harp', pad='cello', prog4=[(0, 'min7'), (7, 'min7'), (10, 'maj'), (5, 'maj7')],
         motif='moon', perc='sparse', wet=0.42, ls_db=-3.0, seed=5515),
    dict(id='alma', title='阿尔玛共和国', tonic=50, scale='dorian', bpm=100, lead=('clarinet', None), lead2=('accordion', None),
         arp='guitar', pad='viola', prog4=[(0, 'min'), (7, 'maj'), (3, 'maj'), (10, 'maj')],
         motif='folk', perc='dance', wet=0.26, ls_db=-4.0, seed=5616),
    dict(id='shenghui', title='辉圣共和国', tonic=45, scale='major', bpm=64, lead=('choir', 'ah'), lead2=('brass', 'horn'),
         arp='bell', pad='cello', prog4=[(0, 'maj'), (5, 'maj'), (9, 'min'), (7, 'sus4')],
         motif='chorale', perc='solemn', wet=0.46, ls_db=-3.0, seed=5717),
    dict(id='nanan', title='南岸联盟', tonic=49, scale='dorian', bpm=96, lead=('clarinet', None), lead2=('pluck', 'guitar'),
         arp='guitar', pad='viola', prog4=[(0, 'min7'), (5, 'min7'), (10, 'maj7'), (7, 'dom7')],
         motif='syncopa', perc='bossa', wet=0.24, ls_db=-4.0, seed=5818),
    dict(id='yunling', title='云岭共和国', tonic=48, scale='pent_maj', bpm=80, lead=('dizi', 'dizi'), lead2=('erhu', None),
         arp='harp', pad='cello', prog4=[(0, 'maj'), (9, 'min7'), (5, 'maj'), (7, 'sus4')],
         motif='mountain', perc='soft', wet=0.36, ls_db=-3.5, seed=5919),
    dict(id='hezhou', title='河洲共和国', tonic=53, scale='major', bpm=84, lead=('piano', None), lead2=('strings', 'violin'),
         arp='harp', pad='viola', prog4=[(0, 'maj7'), (4, 'min7'), (9, 'min7'), (5, 'maj7')],
         motif='river', perc='light', wet=0.30, ls_db=-3.5, seed=6020),
    dict(id='chilin', title='赤林共和国', tonic=50, scale='pent_min', bpm=108, lead=('dizi', 'dizi'), lead2=('brass', 'horn'),
         arp='pipa', pad='cello', prog4=[(0, 'min'), (3, 'maj'), (7, 'min'), (5, 'maj')],
         motif='vigorous', perc='drive', wet=0.28, ls_db=-4.5, seed=6121),
    dict(id='jiajiao', title='岬角共和国', tonic=43, scale='minor', bpm=98, lead=('brass', 'horn'), lead2=('accordion', None),
         arp='harp', pad='cello', prog4=[(0, 'min'), (8, 'maj'), (10, 'maj'), (7, 'dom7')],
         motif='nautical', perc='march', wet=0.30, ls_db=-4.0, seed=6222),
    dict(id='zhusha', title='朱砂酋长国', tonic=40, scale='phryg_dom', bpm=90, lead=('clarinet', None), lead2=('erhu', None),
         arp='oud', pad='cello', prog4=[(0, 'maj'), (1, 'maj'), (0, 'maj'), (7, 'min')],
         motif='mirage', perc='frame', wet=0.34, ls_db=-4.0, seed=6323),
    dict(id='linhan', title='临汉共和国', tonic=48, scale='pent_maj', bpm=94, lead=('brass', 'trumpet'), lead2=('strings', 'violin'),
         arp='guzheng', pad='viola', prog4=[(0, 'maj'), (9, 'min'), (5, 'maj'), (7, 'dom7')],
         motif='anthem', perc='march', wet=0.32, ls_db=-4.0, seed=6424),
    dict(id='fanhe', title='梵河共和国', tonic=46, scale='minor', bpm=68, lead=('dizi', 'xiao'), lead2=('bell', None),
         arp='oud', pad='cello', prog4=[(0, 'min'), (10, 'maj'), (8, 'maj'), (7, 'min')],
         motif='sacred', perc='drone', wet=0.44, ls_db=-3.5, seed=6525),
    dict(id='jinxiang', title='金象王国', tonic=50, scale='pent_maj', bpm=78, lead=('marimba', None), lead2=('dizi', 'xiao'),
         arp='harp', pad='cello', prog4=[(0, 'maj'), (7, 'sus4'), (5, 'maj'), (7, 'maj')],
         motif='gamelan', perc='temple', wet=0.36, ls_db=-4.0, seed=6626),
    dict(id='bihuan', title='碧环联邦', tonic=51, scale='dorian', bpm=98, lead=('marimba', None), lead2=('clarinet', None),
         arp='harp', pad='viola', prog4=[(0, 'min9'), (7, 'min7'), (3, 'maj7'), (10, 'maj7')],
         motif='minimal', perc='light', wet=0.28, ls_db=-3.5, seed=6727),
    dict(id='lanmei', title='澜湄共和国', tonic=50, scale='pent_min', bpm=82, lead=('pluck', 'pipa'), lead2=('dizi', 'xiao'),
         arp='guzheng', pad='cello', prog4=[(0, 'min'), (5, 'min'), (8, 'maj'), (7, 'sus4')],
         motif='waterway', perc='soft', wet=0.32, ls_db=-3.5, seed=6828),
]

# 8 首核心加长曲 B 段（同调同 BPM，16 小节呼应与发展段）
BPART_SPECS = [
    dict(id='bpart-shanhe', key='shanhe', title='山河序曲·云阔', tonic=55, scale='major', bpm=72,
         lead=('strings', 'violin'), lead2=('brass', 'horn'), arp='harp', pad='cello',
         prog4=[(0, 'maj7'), (7, 'sus4'), (9, 'min7'), (5, 'maj7')], motif='anthem', perc='march_soft', wet=0.34, seed=7101),
    dict(id='bpart-shitu', key='shitu', title='漫漫仕途·远行', tonic=50, scale='major', bpm=80,
         lead=('strings', 'violin'), lead2=('clarinet', None), arp='guitar', pad='cello',
         prog4=[(0, 'maj7'), (9, 'min7'), (5, 'maj'), (7, 'dom7')], motif='lyrical', perc='light', wet=0.28, seed=7202),
    dict(id='bpart-anliu', key='anliu', title='暗流·潜渊', tonic=36, scale='minor', bpm=66,
         lead=('strings', 'cello'), lead2=('clarinet', None), arp='harp', pad='cello',
         prog4=[(0, 'min'), (8, 'maj7'), (5, 'min'), (7, 'sus4')], motif='lament', perc='soft', wet=0.40, seed=7303),
    dict(id='bpart-meet-council', key='meet-council', title='议程之上·交锋', tonic=50, scale='minor', bpm=80,
         lead=('strings', 'violin'), lead2=('brass', 'trombone'), arp='yangqin', pad='cello',
         prog4=[(0, 'min'), (10, 'maj'), (8, 'maj'), (7, 'dom7')], motif='fanfare', perc='march', wet=0.28, seed=7404),
    dict(id='bpart-econ-market', key='econ-market', title='脉动之城·破浪', tonic=55, scale='mixolyd', bpm=110,
         lead=('piano', None), lead2=('brass', 'trumpet'), arp='guitar', pad='viola',
         prog4=[(0, 'dom7'), (5, 'maj7'), (2, 'min7'), (7, 'dom7')], motif='bounce', perc='drive', wet=0.22, seed=7505),
    dict(id='bpart-gov-night', key='gov-night', title='夜灯·三更', tonic=55, scale='lydian', bpm=62,
         lead=('piano', None), lead2=('dizi', 'xiao'), arp='celesta', pad='cello',
         prog4=[(0, 'maj7'), (5, 'maj7'), (2, 'maj'), (7, 'maj7')], motif='moon', perc='sparse', wet=0.38, seed=7606),
    dict(id='bpart-renjian', key='renjian', title='人间烟火·灯火', tonic=53, scale='pent_maj', bpm=92,
         lead=('pluck', 'guitar'), lead2=('dizi', 'dizi'), arp='guitar', pad='viola',
         prog4=[(0, 'maj'), (7, 'maj'), (9, 'min'), (5, 'maj')], motif='folk', perc='bossa', wet=0.26, seed=7707),
    dict(id='bpart-intl-neg', key='intl-neg', title='圆桌·筹谋', tonic=45, scale='dorian', bpm=72,
         lead=('clarinet', None), lead2=('strings', 'cello'), arp='harp', pad='cello',
         prog4=[(0, 'min9'), (5, 'min7'), (10, 'maj7'), (7, 'dom7')], motif='call', perc='light', wet=0.32, seed=7808),
]

# 不同轮廓目标曲线（16 个八分音符槽位，数值为相对主音的音阶级倾向高度 -6..+9）
CONTOURS = {
    'arch': [-3, 0, 2, 3, 4, 3, 2, 0, 2, 4, 5, 4, 2, 1, 0, -1],
    'wave': [0, 2, 4, 2, 0, 2, 3, 1, 2, 5, 4, 2, 1, 0, 2, 0],
    'cascade': [5, 4, 3, 2, 4, 3, 2, 1, 3, 2, 1, 0, 2, 1, 0, -2],
    'lament': [2, 3, 2, 1, 0, -1, -2, -1, 0, 1, 0, -2, -1, 0, 1, 0],
    'swell': [-4, -2, -1, 0, 1, 2, 4, 5, 4, 2, 3, 2, 1, 0, 2, 0],
    'stepup': [0, 1, 2, 3, 2, 3, 4, 5, 3, 4, 5, 6, 4, 3, 2, 0],
    'bounce': [0, 3, 2, 4, 0, 3, 2, 5, 3, 4, 2, 3, 1, 2, 0, -2],
    'call': [0, 0, 4, 3, 2, 1, 0, 2, 3, 5, 4, 3, 2, 1, 0, 0],
    'arabesque': [0, 1, 0, 3, 2, 1, 4, 3, 5, 4, 2, 3, 1, 0, 1, 0],
    'fanfare': [0, 4, 7, 4, 5, 4, 2, 4, 5, 7, 9, 7, 5, 4, 2, 0],
    'lyrical': [2, 1, 0, 2, 4, 3, 2, 4, 5, 4, 2, 1, 0, 2, 1, 0],
    'glacier': [7, 5, 4, 2, 4, 2, 0, -2, -3, 0, 2, 4, 2, 0, -2, 0],
    'royal': [0, 2, 4, 5, 4, 2, 0, 4, 7, 5, 4, 2, 4, 2, 0, 0],
    'tarantella': [0, 2, 3, 5, 4, 3, 2, 4, 3, 2, 0, 1, 3, 2, 0, -1],
    'moon': [4, 2, 1, 0, 2, 1, -2, 0, 4, 5, 4, 2, 1, 0, 2, 1],
    'folk': [0, 2, 3, 2, 0, 2, 4, 3, 2, 4, 5, 3, 2, 1, 0, 2],
    'chorale': [0, 0, 2, 3, 4, 3, 2, 1, 2, 4, 5, 4, 3, 2, 1, 0],
    'syncopa': [0, 3, 2, 4, 5, 3, 2, 0, 3, 4, 5, 4, 2, 3, 1, 0],
    'mountain': [4, 5, 4, 2, 0, 2, 4, 2, 1, 2, 0, -2, 0, 2, 4, 2],
    'river': [0, 2, 4, 5, 4, 5, 4, 2, 0, 2, 3, 4, 2, 1, 0, 2],
    'vigorous': [0, 0, 4, 5, 4, 4, 2, 4, 5, 7, 5, 4, 2, 4, 0, 0],
    'nautical': [0, 4, 5, 4, 2, 0, 2, 4, 7, 5, 4, 5, 2, 4, 0, 0],
    'mirage': [0, 1, 4, 3, 1, 0, -1, 0, 1, 4, 5, 4, 1, 3, 1, 0],
    'anthem': [4, 4, 5, 7, 5, 4, 2, 4, 5, 4, 2, 0, 2, 4, 2, 0],
    'sacred': [0, 2, 3, 4, 3, 2, 0, 1, 0, 3, 2, 1, 0, -2, 0, 0],
    'gamelan': [2, 4, 2, 0, 4, 2, 0, 4, 2, 4, 5, 4, 2, 0, 2, 0],
    'minimal': [0, 2, 3, 2, 0, 2, 4, 3, 0, 2, 3, 5, 3, 2, 1, 0],
    'waterway': [2, 3, 2, 0, 2, 4, 5, 4, 2, 3, 2, 0, 1, 2, 0, 0],
}

# 节奏型（16 个八分槽位的时值长度，单位拍；0 表示空拍不占音——简化用门长与空槽集合）
RHYTHMS = {
    'flow':   ([0, 1.5, 2.5, 3, 4.5, 5.5, 6, 8, 9.5, 10.5, 11, 12.5, 13.5, 14.5], [1.4, 1.0, 0.5, 0.5, 1.4, 0.5, 1.5, 1.4, 0.5, 0.5, 0.5, 1.0, 1.0, 1.5]),
    'dance':  ([0, 0.75, 1.5, 2, 2.75, 3.5, 4, 4.75, 5.5, 6, 6.75, 7.5, 8, 9, 10, 11, 12, 13, 14, 15], None),
    'sync':   ([0, 0.75, 1.5, 3, 4, 5.25, 6, 7, 8, 8.75, 10.5, 11, 12, 13, 14.5], None),
    'solemn': ([0, 2, 3, 4, 6, 8, 10, 11, 12, 14], None),
}

def _mk_chord(root_tonic, rel, q):
    r = root_tonic + rel
    # 移到舒适垫音区 [46..58]
    while r < 46:
        r += 12
    while r > 58:
        r -= 12
    return chord(r, q)

def _compose_phrase(rng, spec, bars_n, t0, beat, prog4, variant=0):
    """基于和弦音强拍锚定 + 轮廓高度约束 + 调式音阶经过音生成旋律事件列表 [(dt_beats, midi, dur_beats)]。
    保证强拍落在当前和弦内音上，乐句末落在主音或五音上，音乐性与独特性兼顾。
    """
    scale_iv = SCALES[spec['scale']]
    tonic = spec['tonic'] + 12
    # 每国由 tonic/seed 挑选 3 个节奏模板混合，避免千曲一面
    rkeys = list(RHYTHMS.keys())
    rk = rkeys[(spec['seed'] + variant * 3) % len(rkeys)]
    if rk == 'flow':
        slots, durs = RHYTHMS['flow']
        notes = []
        for si, boff in enumerate(slots):
            notes.append((boff, durs[si]))
    else:
        onsets = RHYTHMS[rk][0]
        notes = []
        for si, boff in enumerate(onsets):
            nxt = onsets[si + 1] if si + 1 < len(onsets) else 16.0
            dur_b = max(0.45, min(2.0, (nxt - boff) * (0.88 if rk != 'solemn' else 0.95)))
            notes.append((boff, dur_b))

    # 4 小节循环模板微调：variant 0/1/2 做节奏抽音或花奏差异
    if variant == 1:
        notes = notes[:max(8, len(notes) - 4)] + [(14.0, 1.8)]
    elif variant == 2 and len(notes) > 10:
        # 加入两处十六分花奏
        nb = []
        for idx, (boff, db) in enumerate(notes):
            if idx in (2, 9) and db >= 0.9:
                nb.append((boff, db * 0.45))
                nb.append((boff + db * 0.5, db * 0.45))
            else:
                nb.append((boff, db))
        notes = nb

    contour = CONTOURS.get(spec['motif'], CONTOURS['wave'])
    out = []
    prev_m = tonic + 7
    for idx, (boff, db) in enumerate(notes):
        bar_in = int(boff // 4) % 4
        # 和弦根音与性质：每小节按 prog4 循环（bars_n>4 时按 4 小节一轮推进）
        rel, q = prog4[(bar_in) % len(prog4)]
        ch_abs = chord(tonic - 12 + rel, q)
        ch_norm = sorted(list(set([(c % 12) for c in ch_abs])))
        # 目标音高（连续轮廓映射）
        ci = int((boff / 16.0) * len(contour)) % len(contour)
        cval = contour[ci] + (2 if variant == 2 else 0) - (2 if variant == 3 else 0)
        target = tonic + int(round(cval * 1.6)) + 5
        strong = abs((boff % 2)) < 0.01 or abs((boff % 4) - 3) < 0.01
        last_note = idx >= len(notes) - 2
        if last_note:
            # 终止落主音或五音（最后一小节落主音）
            cand_pool = [tonic + 12 * k + iv for k in (0, 1) for iv in (0, 7)]
            m = min(cand_pool, key=lambda x: abs(x - target) * 1.4 + abs(x - prev_m) * 0.35)
        elif strong:
            # 和弦内音：优先音阶级数接近 contour 目标且在 ch_norm 音程内
            cand_pool = [tonic + 12 * k + pc for k in (-1, 0, 1, 2) for pc in ch_norm if 48 <= tonic + 12 * k + pc <= 88]
            m = min(cand_pool, key=lambda x: abs(x - target) * 1.3 + abs(x - prev_m) * 0.28)
        else:
            # 经过音/邻音：在调式音阶内取离目标与前音都近的音
            cand_pool = [tonic + 12 * k + iv for k in (-1, 0, 1) for iv in scale_iv if 50 <= tonic + 12 * k + iv <= 86]
            m = min(cand_pool, key=lambda x: abs(x - target) * 1.1 + abs(x - prev_m) * 0.45)
        m = int(max(52, min(86, m)))
        out.append((boff, m, db))
        prev_m = m
    return out

def _drum_pulse(m, t, kind, gain=0.1, pan=0.0, seed=0):
    if kind == 'low':
        m.add(t, drum_low(f0=52, dur=0.8, vel=0.5, decay=0.24, click=0.05, seed=seed), gain=gain, pan=pan, wet=0.22)
    elif kind == 'snare':
        m.add(t, snare(vel=0.36, decay=0.05, tone=185, seed=seed), gain=gain, pan=pan, wet=0.24)
    elif kind == 'dum':
        m.add(t, hand_dum(vel=0.42, f0=92, dur=0.35, seed=seed), gain=gain, pan=pan, wet=0.18)
    elif kind == 'tek':
        m.add(t, hand_tek(vel=0.36, dur=0.2, seed=seed), gain=gain, pan=pan, wet=0.2)
    elif kind == 'riq':
        m.add(t, riq(vel=0.3, dur=0.2, seed=seed), gain=gain, pan=pan, wet=0.2)
    elif kind == 'shaker':
        m.add(t, shaker(vel=0.22, dur=0.14, decay=0.04, seed=seed), gain=gain, pan=pan, wet=0.16)
    elif kind == 'wood':
        m.add(t, woodblock(vel=0.32, f0=820, dur=0.12, seed=seed), gain=gain, pan=pan, wet=0.2)
    elif kind == 'kick':
        m.add(t, kick_soft(vel=0.45, f0=52, dur=0.4, seed=seed), gain=gain, pan=pan, wet=0.18)

def _play_perc(m, perc, bar_i, tb, beat, seed):
    s = seed + bar_i * 31
    if perc == 'war':
        for off, g, k in [(0, 0.11, 'low'), (1.5, 0.06, 'tek'), (2, 0.09, 'low'), (3, 0.06, 'dum')]:
            _drum_pulse(m, tb + off * beat, k, g, 0.04, s + int(off * 10))
        if bar_i % 4 == 3:
            for k in range(4):
                m.add(tb + (3.0 + 0.2 * k) * beat, snare(vel=0.22 + 0.04 * k, decay=0.05, tone=180, seed=s + k), gain=0.05, pan=0.1, wet=0.25)
    elif perc == 'march' or perc == 'march_soft':
        mult = 1.0 if perc == 'march' else 0.68
        _drum_pulse(m, tb, 'low', 0.085 * mult, 0.0, s)
        _drum_pulse(m, tb + 2 * beat, 'low', 0.065 * mult, 0.0, s + 1)
        for off in (0.5, 1.5, 2.5, 3.5):
            m.add(tb + off * beat, snare(vel=0.24 * mult, decay=0.05, tone=190, seed=s + int(off * 2)), gain=0.055 * mult, pan=0.08, wet=0.22)
    elif perc in ('frame', 'med'):
        for off, k, g in [(0, 'dum', 0.11), (0.75, 'tek', 0.06), (1.5, 'dum', 0.08), (2, 'tek', 0.06), (2.5, 'riq', 0.06), (3, 'dum', 0.09), (3.5, 'tek', 0.07)]:
            _drum_pulse(m, tb + off * beat, k, g, -0.12, s + int(off * 20))
    elif perc == 'tropical':
        for off, k, g in [(0, 'kick', 0.1), (1.5, 'dum', 0.08), (2, 'kick', 0.07), (3, 'tek', 0.08)]:
            _drum_pulse(m, tb + off * beat, k, g, 0.0, s + int(off * 10))
        for k in range(8):
            _drum_pulse(m, tb + k * 0.5 * beat, 'shaker', 0.045 if k % 2 == 0 else 0.03, 0.18, s + 40 + k)
        if bar_i % 2 == 1:
            _drum_pulse(m, tb + 3.5 * beat, 'wood', 0.06, -0.2, s + 70)
    elif perc in ('light', 'bossa', 'dance'):
        if perc == 'bossa':
            offs = [(0, 0.075, 'low'), (1.5, 0.045, 'tek'), (2, 0.06, 'low'), (3.5, 0.05, 'tek')]
        elif perc == 'dance':
            offs = [(0, 0.08, 'kick'), (1, 0.05, 'tek'), (2, 0.08, 'kick'), (3, 0.05, 'dum'), (3.5, 0.045, 'tek')]
        else:
            offs = [(0, 0.065, 'low'), (2, 0.045, 'dum')]
        for off, g, k in offs:
            _drum_pulse(m, tb + off * beat, k, g, 0.05, s + int(off * 7))
        for k in (0, 2, 4, 6):
            _drum_pulse(m, tb + k * 0.5 * beat, 'shaker', 0.03, -0.15, s + 80 + k)
    elif perc in ('drive', 'sea'):
        for off, k, g in [(0, 'low', 0.1), (1, 'dum', 0.06), (2, 'low', 0.08), (3, 'tek', 0.06), (3.5, 'tek', 0.05)]:
            _drum_pulse(m, tb + off * beat, k, g, 0.0, s + int(off * 11))
        if perc == 'drive':
            for off in (1, 3):
                m.add(tb + off * beat, snare(vel=0.28, decay=0.05, tone=200, seed=s + int(off)), gain=0.055, pan=0.06, wet=0.2)
    elif perc == 'solemn':
        _drum_pulse(m, tb, 'low', 0.075, 0.0, s)
        if bar_i % 2 == 0:
            _drum_pulse(m, tb + 2.5 * beat, 'low', 0.05, 0.0, s + 2)
    elif perc == 'temple':
        _drum_pulse(m, tb, 'low', 0.07, 0.0, s)
        _drum_pulse(m, tb + 1.5 * beat, 'wood', 0.06, 0.14, s + 3)
        _drum_pulse(m, tb + 2.5 * beat, 'wood', 0.05, -0.14, s + 5)
        if bar_i % 4 == 0:
            m.add(tb, gong(f0=118, dur=5.0, vel=0.28), gain=0.07, pan=0.0, wet=0.5)
    elif perc in ('soft', 'sparse'):
        _drum_pulse(m, tb, 'low', 0.045 if perc == 'sparse' else 0.06, 0.0, s)
        if perc == 'soft' and bar_i % 2 == 1:
            _drum_pulse(m, tb + 2 * beat, 'dum', 0.04, 0.1, s + 9)
    elif perc == 'drone':
        if bar_i % 4 == 0:
            m.add(tb, gong(f0=98, dur=6.0, vel=0.24), gain=0.06, pan=0.0, wet=0.5)

def _play_lead_line(m, fn, kind, phrase, t0, beat, gain, pan, wet, shift=0, vel=0.52, gate=0.94):
    for (b, mm, db) in phrase:
        dur = max(0.12, db * beat * gate)
        kw = dict(vel=vel, attack=0.05, release=0.2)
        if fn == 'strings':
            kw.update(kind=kind or 'violin', attack=0.16, release=0.35)
        elif fn == 'brass':
            kw.update(kind=kind or 'horn', attack=0.09, release=0.25)
        elif fn == 'dizi':
            kw.update(kind=kind or 'dizi')
        elif fn == 'erhu':
            kw.update()
        elif fn == 'choir':
            kw.update(kind=kind or 'ah')
        elif fn == 'pluck':
            kw.update(kind=kind or 'guitar')
        # 统一调用桩乐器函数（fn 名为全局字符串）
        inst = globals()[fn]
        m.add(t0 + b * beat, inst(mm + shift, dur, **kw), gain=gain, pan=pan, wet=wet)

def _build_theme_from_spec(spec):
    bpm = float(spec['bpm']); beat = 60.0 / bpm; bar = 4 * beat
    bars = spec.get('bars', 32)
    dur = bars * bar
    rng = __import__('numpy').random.RandomState(spec['seed'])
    m = Mix(dur, loop=True, seed=spec['seed'], ir=spec.get('ir', 'hall'), wet=spec['wet'], rms=-19.0)
    lfn, lkind = spec['lead']
    ffn, fkind = spec['lead2']
    prog4 = spec['prog4']
    tonic = spec['tonic']

    # 和弦床与低音 + 打击：32 小节布局 0..3 引子 / 4..15 A呈示 / 16..23 B发展 / 24..27 B变奏高潮 / 28..31 回落再现
    for b in range(bars):
        tb = b * bar
        rel, q = prog4[b % 4]
        ch = _mk_chord(tonic, rel, q)
        full = b >= 4
        pad_gain = 0.048 if full else 0.042
        if b >= 16 and b < 28:
            pad_gain = 0.058
        pk = spec.get('pad', 'viola')
        pad_notes(m, strings, ch, tb, bar + 0.12, gain=pad_gain, pan=0.0, wet=spec['wet'], vel=0.36,
                  kind=pk, attack=0.45, release=0.5, voices=2)
        # 和声垫上加一层轻弦乐群暖色（高五度转位轻音，增加宽阔感）
        if full and b % 2 == 0:
            hi = [x + 12 for x in ch[:3]]
            pad_notes(m, strings, hi, tb, 2 * bar, gain=0.026, pan=0.05, wet=spec['wet'], vel=0.28,
                      kind='viola', attack=0.6, release=0.6, voices=2)

        # 贝斯（acoustic bass prog 32，音区控制 >=33 防次低频堆积）
        br = ch[0] - 12
        while br < 33:
            br += 12
        while br > 45:
            br -= 12
        if b >= 2:
            _bass_play(m, br, b, tb, beat, spec['perc'], full or b >= 1)

        # 分解和弦织体（引子与段落间不断，保证 loop 首尾织体连续）
        arp_kind = spec['arp']
        inst_arp = pluck if arp_kind in ('guzheng', 'pipa', 'yangqin', 'guitar', 'oud', 'harp') else (bell if arp_kind == 'bell' else (celesta if arp_kind == 'celesta' else pluck))
        pk_real = None if arp_kind in ('bell', 'celesta') else arp_kind
        seq = ch + [ch[0] + 12, ch[1] + 12 if len(ch) > 1 else ch[0] + 7]
        step = 0.5 if (full and b >= 4) else 1.0
        count = int(bar / (step * beat))
        for k in range(count):
            if not full and k % 2 == 1 and b % 2 == 1:
                continue
            nm = seq[(k + (b % 2)) % len(seq)]
            dur_n = step * beat * 0.95
            if pk_real is None:
                sg = inst_arp(nm, dur_n, vel=0.34)
            else:
                sg = inst_arp(nm, dur_n, vel=0.36, kind=pk_real)
            m.add(tb + k * step * beat, sg, gain=0.042 if full else 0.05, pan=0.22 * ((k % 2) * 2 - 1) * 0.6, wet=spec['wet'])

        # 打击乐：前 2 小节与最后 1 小节收轻以形成呼吸，中段全奏
        if b < 2 or b == bars - 1:
            if perc_soft_perc(spec['perc']):
                _drum_pulse(m, tb, 'low', 0.035, 0.0, spec['seed'] + b)
        elif b < 4:
            _drum_pulse(m, tb, 'low', 0.05, 0.0, spec['seed'] + b)
        else:
            _play_perc(m, spec['perc'], b, tb, beat, spec['seed'])

        # 高潮铜管/弦乐长音衬托（16..27 小节）：为「发展段有高潮」提供真实能量弧线
        if 16 <= b < 28 and b % 2 == 0:
            for j, nm in enumerate(ch[1:3]):
                m.add(tb, brass(nm - 12 if nm - 12 >= 42 else nm, 1.8 * bar, vel=0.3, kind='horn' if j == 0 else 'trombone',
                                attack=0.16, release=0.4), gain=0.042, pan=-0.18 + 0.36 * j, wet=spec['wet'])

    # 主题动机 4 小节：A1 (4..8 小节), A2 加对位 (8..12), A3 (12..16)
    p_a1 = _compose_phrase(rng, spec, 4, 0, beat, prog4, variant=0)
    p_a2 = _compose_phrase(rng, spec, 4, 0, beat, prog4, variant=1)
    # B 段动机变奏（用 variant 2 花奏 + 高五度移位起始）
    p_b1 = _compose_phrase(rng, spec, 4, 0, beat, prog4, variant=2)

    # 引子独奏预告（0..4 小节，取 A1 前半并高八度/轻音量）
    _play_lead_line(m, lfn, lkind, p_a1[:7], 0 * bar, beat, 0.085, -0.18, spec['wet'], shift=12 if lfn in ('dizi', 'marimba', 'pluck') else 0, vel=0.38)

    # A 呈示
    _play_lead_line(m, lfn, lkind, p_a1, 4 * bar, beat, 0.16, 0.0, spec['wet'], shift=0, vel=0.56)
    _play_lead_line(m, ffn, fkind, [(b, mm - 12 if mm - 12 >= 44 else mm, db * 1.1) for (b, mm, db) in p_a1[3::2]], 4 * bar, beat, 0.055, 0.2, spec['wet'], vel=0.4)
    _play_lead_line(m, lfn, lkind, p_a2, 8 * bar, beat, 0.165, 0.06, spec['wet'], shift=0, vel=0.58)
    # 副旋律对位（8..12 小节反向长音）
    for (b, mm, db) in p_b1[::3]:
        m.add((8 * bar) + b * beat, pluck(mm - 5, 1.6 * beat, vel=0.34, kind='harp' if lfn != 'piano' else 'yangqin'), gain=0.05, pan=-0.25, wet=spec['wet'])

    # A3 (12..16)
    _play_lead_line(m, lfn, lkind, p_a1, 12 * bar, beat, 0.155, -0.05, spec['wet'], shift=0, vel=0.55)

    # B 发展 (16..24) 高亢展开
    _play_lead_line(m, lfn, lkind, p_b1, 16 * bar, beat, 0.17, 0.04, spec['wet'], shift=2 if lfn in ('piano', 'marimba', 'brass') else 0, vel=0.6)
    _play_lead_line(m, ffn, fkind, p_a1, 20 * bar, beat, 0.11, -0.2, spec['wet'], shift=-5 if lfn != 'brass' else -7, vel=0.48)
    # 24..28 主奏再现加强 + 对位三度叠置
    _play_lead_line(m, lfn, lkind, p_a2, 24 * bar, beat, 0.17, 0.0, spec['wet'], shift=0, vel=0.6)
    _play_lead_line(m, lfn, lkind, [(b, mm - 4, db) for (b, mm, db) in p_a2[:10]], 24 * bar, beat, 0.075, 0.22, spec['wet'], shift=0, vel=0.45)

    # 回落段 (28..32)：稀疏再现引子动机并收在主和弦，与 0 小节引子无缝衔接
    _play_lead_line(m, lfn, lkind, p_a1[:6], 28 * bar, beat, 0.12, 0.12, spec['wet'], shift=0, vel=0.45)
    _play_lead_line(m, ffn, fkind, p_b1[8:], 30 * bar, beat, 0.085, -0.14, spec['wet'], shift=0, vel=0.38)

    return m

def perc_soft_perc(p):
    return p not in ('war', 'drive', 'march', 'temple')

def _bass_play(m, br, b, tb, beat, perc, active):
    vel = 0.46 if active else 0.36
    g = 0.12 if active else 0.1
    if perc in ('march', 'war', 'drive', 'march_soft'):
        m.add(tb, bass(br, 0.9 * beat, vel=vel), gain=g, pan=0.0, wet=0.14)
        m.add(tb + 2 * beat, bass(br, 0.9 * beat, vel=vel * 0.9), gain=g * 0.92, pan=0.0, wet=0.14)
        m.add(tb + 3 * beat, bass(br + (7 if b % 2 == 0 else 5), 0.85 * beat, vel=vel * 0.8), gain=g * 0.75, pan=0.0, wet=0.14)
    elif perc in ('frame', 'med', 'tropical', 'dance', 'bossa'):
        m.add(tb, bass(br, 0.85 * beat, vel=vel), gain=g, pan=0.0, wet=0.14)
        m.add(tb + 1.5 * beat, bass(br, 0.6 * beat, vel=vel * 0.8), gain=g * 0.8, pan=0.0, wet=0.14)
        m.add(tb + 2.5 * beat, bass(br, 1.2 * beat, vel=vel * 0.85), gain=g * 0.85, pan=0.0, wet=0.14)
    else:
        m.add(tb, bass(br, 3.4 * beat, vel=vel * 0.85), gain=g * 0.95, pan=0.0, wet=0.16)


def _make_country_fn_clean(sp):
    def _fn():
        bpm = float(sp['bpm']); beat = 60.0 / bpm; bar = 4 * beat
        # _build_theme_from_spec 内部 return m（EventMix）
        return _build_theme_from_spec(sp)
    return _fn

for _sp in C28_SPECS:
    globals()['track_c_%s' % _sp['id']] = _make_country_fn_clean(_sp)

def _make_bpart_fn(bp):
    # B 段谱面直接复用主题生成器（16 小节），但把引子做得更短/直接进入发展织体，使其适合接在 A 尾后
    sp = dict(bp)
    sp['bars'] = 16
    sp['ir'] = 'hall'
    def _fn():
        m = _build_theme_from_spec_16(sp)
        return m
    return _fn

def _build_theme_from_spec_16(sp):
    bpm = float(sp['bpm']); beat = 60.0 / bpm; bar = 4 * beat
    bars = 16; dur = bars * bar
    m = Mix(dur, loop=True, seed=sp['seed'], ir='hall', wet=sp['wet'], rms=-19.0)
    lfn, lkind = sp['lead']; ffn, fkind = sp['lead2']
    prog4 = sp['prog4']; tonic = sp['tonic']
    rng = __import__('numpy').random.RandomState(sp['seed'])
    # 重新指向 sp 的 arp
    for b in range(bars):
        tb = b * bar
        rel, q = prog4[b % 4]
        ch = _mk_chord(tonic, rel, q)
        pad_notes(m, strings, ch, tb, bar + 0.12, gain=0.054 if 4 <= b < 12 else 0.044, pan=0.0, wet=sp['wet'],
                  vel=0.36, kind=sp['pad'], attack=0.4, release=0.5, voices=2)
        br = ch[0] - 12
        while br < 33:
            br += 12
        while br > 45:
            br -= 12
        _bass_play(m, br, b, tb, beat, sp['perc'], b >= 2)
        ak = sp['arp']
        arp_kind = ak if ak in ('guzheng', 'pipa', 'yangqin', 'guitar', 'oud', 'harp') else 'harp'
        seq = ch + [ch[0] + 12]
        step = 0.5
        for k in range(int(bar / (step * beat))):
            nm = seq[(k + (b % 2)) % len(seq)]
            m.add(tb + k * step * beat, pluck(nm, step * beat * 0.95, vel=0.36, kind=arp_kind),
                  gain=0.042, pan=0.14 * ((k % 2) * 2 - 1), wet=sp['wet'])
        _play_perc(m, sp['perc'], b, tb, beat, sp['seed'])
        # 铜管高潮厚衬（第 4..12 小节每 2 小节）
        if 4 <= b < 12 and b % 2 == 0:
            for j, nm in enumerate(ch[1:3]):
                m.add(tb, brass(nm - 12 if nm - 12 >= 42 else nm, 1.8 * bar, vel=0.3, kind='horn' if j == 0 else 'trombone',
                                attack=0.14, release=0.35), gain=0.04, pan=-0.15 + 0.3 * j, wet=sp['wet'])
    p1 = _compose_phrase(rng, sp, 4, 0, beat, prog4, variant=2)
    p2 = _compose_phrase(rng, sp, 4, 0, beat, prog4, variant=1)
    # 0..4 小节：承接 A 段尾音的 B 段呈示
    _play_lead_line(m, lfn, lkind, p1, 0 * bar, beat, 0.16, 0.0, sp['wet'], shift=0, vel=0.56)
    _play_lead_line(m, lfn, lkind, p2, 4 * bar, beat, 0.17, 0.05, sp['wet'], shift=0, vel=0.58)
    # 4..8 小节展开
    _play_lead_line(m, lfn, lkind, p1, 8 * bar, beat, 0.165, -0.06, sp['wet'], shift=2 if lfn in ('piano', 'marimba') else 0, vel=0.56)
    _play_lead_line(m, ffn, fkind, p2, 8 * bar, beat, 0.085, 0.2, sp['wet'], shift=-5, vel=0.45)
    # 12..16 小节回落呼应 A 段开头和弦，末小节收主音
    p_end = [(b, mm, db) for (b, mm, db) in p2[:8]]
    p_end.append((13.0, tonic + 12, 2.6))
    _play_lead_line(m, lfn, lkind, p_end, 12 * bar, beat, 0.145, 0.0, sp['wet'], shift=0, vel=0.5)
    return m

for _bp in BPART_SPECS:
    globals()['track_%s' % _bp['id'].replace('-', '_')] = _make_bpart_fn(_bp)


# ---------------- 独立国内危机配乐：crisis-front《风暴前线》 ----------------
def track_crisis_front():
    bpm = 104.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=8801, ir='hall', wet=0.3, rms=-19.2)
    # D 小调，3-3-2 紧迫节奏型与低音弦乐固定音型、铜管压迫短句
    PROG = [(0, 'min'), (10, 'maj'), (8, 'maj'), (7, 'dim')]
    tonic = 50
    for b in range(bars):
        tb = b * bar
        rel, q = PROG[b % 4]
        ch = _mk_chord(tonic, rel, q)
        pad_notes(m, strings, ch, tb, bar + 0.08, gain=0.05, pan=0.0, wet=0.3, vel=0.38,
                  kind='cello', attack=0.3, release=0.35, voices=2)
        # 3-3-2 弦乐低音脉冲
        for off in (0.0, 1.5, 3.0):
            mm = ch[0] - 12 + 12  # 保持在大提琴舒适音区
            while mm < 38:
                mm += 12
            m.add(tb + off * beat, strings(mm, 0.68 * beat, vel=0.46, kind='cello', attack=0.05, release=0.12),
                  gain=0.09, pan=-0.1, wet=0.2)
        # 紧迫打击：低鼓 + 军鼓点
        _drum_pulse(m, tb, 'low', 0.1, 0.0, 9000 + b * 10)
        for off, v in [(0.75, 0.2), (1.5, 0.3), (2.25, 0.18), (3.0, 0.32), (3.5, 0.22)]:
            m.add(tb + off * beat, snare(vel=v, decay=0.045, tone=200, seed=9100 + b * 10 + int(off * 4)),
                  gain=0.055, pan=0.08, wet=0.22)
        for off in (0, 0.75, 1.5, 2.25, 3.0, 3.5):
            _drum_pulse(m, tb + off * beat, 'shaker', 0.03, -0.15, 9300 + b * 10 + int(off * 4))
        # 铜管压迫 stabs（发展段加强）
        if b >= 4:
            for nm in ch[:2]:
                m.add(tb + 2.5 * beat, brass(nm + 12 if nm + 12 < 72 else nm, 0.6 * beat, vel=0.36, kind='trombone',
                                             attack=0.04, release=0.14), gain=0.05, pan=0.15, wet=0.28)
        if b >= 12 and b < 20:
            for nm in ch[:3]:
                m.add(tb, brass(nm, 1.9 * bar, vel=0.3, kind='horn', attack=0.12, release=0.3), gain=0.036, pan=-0.12, wet=0.3)
        if b % 8 == 4:
            m.add(tb, cym_swell(vel=0.24, dur=2.4), gain=0.06, pan=0.0, wet=0.5)

    # 紧迫感固定动机（不旋律堆砌，用半音压迫与跳进）
    motif = [(0, 74, 0.5), (0.75, 75, 0.45), (1.5, 74, 0.4), (2.5, 77, 0.5), (3.0, 76, 0.4), (3.5, 75, 0.45),
             (4.0, 74, 0.6), (5.0, 70, 0.4), (5.5, 72, 0.4), (6.0, 73, 1.2), (7.5, 74, 0.45),
             (8.0, 77, 0.5), (8.75, 78, 0.45), (9.5, 77, 0.4), (10.5, 76, 0.5), (11.0, 75, 0.4), (11.5, 74, 0.4),
             (12.0, 73, 0.6), (13.0, 74, 0.5), (14.0, 70, 1.6)]
    for b0, gn, tr in [(2, 0.12, 0), (6, 0.13, 0), (10, 0.14, 0), (14, 0.15, 2), (18, 0.12, 0)]:
        _play_lead_line(m, 'strings', 'viola', motif, b0 * bar, beat, gn, 0.05, 0.32, shift=tr, vel=0.5)
        _play_lead_line(m, 'clarinet', None, motif[:12], b0 * bar, beat, 0.06, -0.2, 0.3, shift=-12, vel=0.4)
    return m


def _build_all_reg():
    reg = {}
    for sp in C28_SPECS:
        tid = 'c-' + sp['id']
        reg[tid] = ('tracks_a_plus', 'track_c_' + sp['id'], sp['title'], True)
    for bp in BPART_SPECS:
        reg[bp['id']] = ('tracks_a_plus', 'track_' + bp['id'].replace('-', '_'), bp['title'], True)
    reg['crisis-front'] = ('tracks_a_plus', 'track_crisis_front', '风暴前线', True)
    return reg

REG_EXTRA = _build_all_reg()
