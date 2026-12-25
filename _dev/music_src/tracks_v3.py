# -*- coding: utf-8 -*-
"""阶段三 v3 新编曲与重编曲集合（统一「庙堂与人间」美学，全部派生自共同动机基因库）。

包含：
1. 新场景曲：meet-council（重要会议）、econ-market（经济金融现代律动）、gov-night（夜灯政务）、hist-moment（重大历史事件单曲）；
2. 重编曲：intl-war、intl-crisis（消灭低频 70%+ 与动态 1.7dB 的持续嗡嗡声）；npc-mentor-boost（恩师加低音提琴衬托）；
3. 人物命运影子变奏（5 首）：引用各人物原版同一动机做同调小调化与冷色配器；
4. 七首独立结局曲（luomu-*）：承接 luomu 七段变奏各自的情绪骨架，独立成曲（非 12s 硬切片），有完整终止式与自然衰减。

本模块须由 sf_render.patch_modules() 在删除旧 sys.modules 后重新 import，从而让全局 Mix 与乐器函数替换为收集器。
"""
import math
from common import *


# ---------------------------------------------------------------------------
# 通用辅助
# ---------------------------------------------------------------------------
def mode_map(notes, src_tonic, src_intervals, dst_tonic, dst_intervals):
    """把基于 src_tonic 的音阶旋律映射到 dst_tonic 的目标调式（自然小调/大调等），保持音区。"""
    out = []
    for b, m, d in notes:
        rel = m - src_tonic
        octv = rel // 12
        pc = rel % 12
        if pc in src_intervals:
            idx = src_intervals.index(pc)
            nr = octv * 12 + dst_intervals[idx]
        else:
            best = min(dst_intervals, key=lambda x: (abs(x - pc), x))
            nr = octv * 12 + best
        out.append((b, dst_tonic + nr, d))
    return out


MAJ = [0, 2, 4, 5, 7, 9, 11]
MIN = [0, 2, 3, 5, 7, 8, 10]
DOR = [0, 2, 3, 5, 7, 9, 10]


def pad_chords(m, chords_by_bar, t0, bar, gain=0.085, vel=0.42, kind='viola', shift=0, wet=0.38, progs_map=None, keys_map=None):
    """chords_by_bar: list of midi chord voicings per bar (each entry a list of midi ints)."""
    for i, ns in enumerate(chords_by_bar):
        if not ns:
            continue
        pad_notes(m, strings, [x + shift for x in ns], t0 + i * bar, bar + 0.22, gain=gain, pan=0.0,
                  wet=wet, vel=vel, kind=kind, attack=0.5, release=0.65, voices=3, bright=0.9)


def roots_per_bar(m, roots, t0, bar, gain=0.13, vel=0.45, prog_inst=None, kind='cello', fifth=True):
    for i, rt in enumerate(roots):
        if rt is None:
            continue
        m.add(t0 + i * bar, strings(rt, bar * 0.92, vel=vel, kind=kind, attack=0.12, release=0.3), gain=gain, pan=-0.04, wet=0.24)
        if fifth and i % 2 == 0:
            m.add(t0 + i * bar + bar * 0.5, strings(rt + 7, bar * 0.4, vel=vel * 0.82, kind=kind, attack=0.1, release=0.25),
                  gain=gain * 0.62, pan=0.06, wet=0.24)


def arp_bar(m, inst, notes, t_bar, bar, n=8, gain=0.09, vel=0.42, pan=0.1, kind=None, wet=0.35, pattern=None, accent_first=True):
    step = bar / float(n)
    pat = pattern or list(range(n))
    for j in range(n):
        idx = pat[j % len(pat)] % len(notes)
        k = notes[idx]
        v = vel * (1.12 if (j % (n // 4) == 0 and accent_first) else 0.88)
        kw = dict(kind=kind) if kind else {}
        m.add(t_bar + j * step, inst(k, step * 1.35, vel=v, **kw), gain=gain, pan=pan + 0.05 * ((j % 2) * 2 - 1), wet=wet)


# ===========================================================================
# 1. meet-council 《议程之上》 重要会议专属：紧张严肃、克制拉锯
#    D minor / F major 交替，80 BPM，24 bars = 72.0s
# ===========================================================================
def track_meet_council():
    bpm = 80.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=301, ir='chamber', wet=0.28, rms=-19.0)
    # D 小调自然音阶映射 A_PHRASE（G4->D4 主音对齐）与 B_PHRASE 片段
    A_dm = mode_map(A_PHRASE, 67, MAJ, 62, MIN)
    B_dm = mode_map(B_PHRASE, 67, MAJ, 62, MIN)
    # 和弦（中音区 voicing，避免低音浑浊）
    Dm9 = [50, 57, 60, 64, 65]
    BbM = [46, 53, 57, 62, 65]
    Gm7 = [43, 50, 55, 58, 62]
    A7s = [45, 52, 57, 61, 64]
    A7 = [45, 52, 55, 57, 61]
    Cm_add = [48, 55, 58, 62]
    Fmaj = [53, 57, 60, 65]

    # 时钟滴答：woodblock 双音（木鱼式）每拍后半拍，前奏与回落极轻，高潮留白
    for b in range(bars):
        t = b * bar
        if b < 4 or (16 <= b < 20) or b >= 20:
            for k in range(4):
                m.add(t + k * beat, woodblock(vel=0.26 if b < 4 else 0.22, f0=920.0 if k % 2 == 0 else 780.0), gain=0.055, pan=0.18, wet=0.18)
                m.add(t + (k + 0.5) * beat, woodblock(vel=0.18, f0=1080.0), gain=0.038, pan=0.22, wet=0.18)

    # 引子 (bars 0-4)：钢琴低音柱式 + 中提琴长音 D 小调悬置
    intro_c = [Dm9, BbM, Gm7, A7s]
    for i, vo in enumerate(intro_c):
        t = i * bar
        m.add(t, piano(38 if i in (0, 3) else 34, bar * 0.95, vel=0.45), gain=0.15, pan=-0.05, wet=0.35)
        arp_bar(m, piano, vo[1:], t, bar, n=4, gain=0.075, vel=0.34, pan=0.05, pattern=[0, 1, 2, 1], wet=0.4)
        pad_notes(m, strings, vo[1:], t, bar + 0.2, gain=0.065, vel=0.34, kind='viola', attack=0.6, release=0.7)

    # A 段 (bars 4-12)：弦乐中音区 staccato ostinato + 钢琴陈述 B_dm 主题
    ost_a = {'Dm9': [57, 62, 65, 64], 'BbM': [53, 58, 62, 57], 'Gm7': [50, 55, 58, 53], 'A7': [52, 57, 61, 55]}
    prog_a = ['Dm9', 'BbM', 'Gm7', 'A7'] * 2
    cmap = {'Dm9': Dm9, 'BbM': BbM, 'Gm7': Gm7, 'A7': A7}
    for i, key in enumerate(prog_a):
        tb = (4 + i) * bar
        ns = ost_a[key]
        for j in range(8):   # 8 分音符脉动，力度强弱交替
            vv = 0.40 if j % 2 == 0 else 0.28
            m.add(tb + j * 0.5 * beat, strings(ns[j % 4], beat * 0.38, vel=vv, kind='viola', attack=0.015, release=0.08),
                  gain=0.072, pan=-0.18, wet=0.25)
        pad_notes(m, strings, cmap[key][1:], tb, bar + 0.2, gain=0.07, vel=0.36, kind='viola')
    play_phrase(m, piano, B_dm, 4 * bar, beat, gain=0.21, pan=0.04, wet=0.38, vel=0.56, gate=0.9, human=0.004)
    # 第 2 个 4 小节加圆号弱奏回应
    play_phrase(m, brass, [(b, k - 12, d * 0.9) for b, k, d in B_dm[:8]], 8 * bar, beat, gain=0.11, pan=0.14, wet=0.42, vel=0.42, kind='horn', attack=0.09)

    # B 发展 (bars 12-16)：F 大调短暂亮色（窗外照进来的一线光），弦乐中高音区奏 A_dm 片段，铜管加厚
    prog_b = [Fmaj, Dm9, BbM, A7s]
    for i, vo in enumerate(prog_b):
        tb = (12 + i) * bar
        pad_notes(m, strings, vo, tb, bar + 0.2, gain=0.095, vel=0.45, kind='violin', attack=0.28, release=0.5)
        roots_per_bar(m, [vo[0] - 12], tb, bar, gain=0.11, vel=0.40, kind='cello')
        for j in range(4):
            m.add(tb + (j + 0.5) * beat, pluck(vo[(j + 2) % len(vo)] + 12, beat * 0.3, vel=0.35, kind='pizz'),
                  gain=0.06, pan=-0.25, wet=0.25)
    a_f = mode_map(A_PHRASE, 67, MAJ, 65, MAJ)   # 主音 F4=65 的 F 大调版本
    play_phrase(m, strings, a_f, 12 * bar, beat, gain=0.15, pan=0.08, wet=0.42, vel=0.50, kind='violin', gate=0.88)
    play_phrase(m, brass, [(b, k - 12, d) for b, k, d in a_f[:10]], 12 * bar, beat, gain=0.115, pan=-0.12, wet=0.4, vel=0.46, kind='horn')

    # 回落与再紧绷 (bars 16-24)：回到 D 小调，圆号长音与弦乐低音问答，结尾停在属七 A7s 准备无缝回环
    tail_prog = [Dm9, Gm7, BbM, A7s, Dm9, BbM, Gm7, A7]
    for i, vo in enumerate(tail_prog):
        tb = (16 + i) * bar
        gain = 0.085 if i >= 4 else 0.07
        pad_notes(m, strings, vo[1:], tb, bar + 0.2, gain=gain, vel=0.38, kind='viola')
        m.add(tb, strings(vo[0] - 12, bar * 0.85, vel=0.38, kind='cello', attack=0.15, release=0.3), gain=0.10, pan=-0.05, wet=0.25)
        if i < 4:
            for j in range(4):
                m.add(tb + j * beat, strings(ost_a[['Dm9', 'Gm7', 'BbM', 'A7'][i]][j], beat * 0.45, vel=0.3, kind='viola', attack=0.02, release=0.1),
                      gain=0.05, pan=-0.2, wet=0.25)
    # 冷色独奏钢琴小动机收尾（D 小调提问句）
    play_phrase(m, piano, T(B_dm[:7], 0), 20 * bar, beat, gain=0.16, pan=0.06, wet=0.46, vel=0.48, gate=0.95)
    # 两次克制定音鼓心跳
    for t in (0.0, 6.0, 12 * bar, 12 * bar + 3 * beat, 16 * bar):
        m.add(t, kick_soft(vel=0.55, f0=64.0, dur=0.45), gain=0.11, pan=0.0, wet=0.32)
    return m


# ===========================================================================
# 2. econ-market 《脉动之城》 经济金融专属：现代、清澈、有机律动、零电子廉价感
#    G 大调 9 和弦色彩，110 BPM，36 bars ≈ 78.55s
# ===========================================================================
def track_econ_market():
    bpm = 110.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 36; dur = bars * bar
    m = Mix(dur, loop=True, seed=302, ir='room', wet=0.22, rms=-19.0)
    # 现代爵士/极简九和弦 voicing（钢琴中高音区，透明不糊）
    C = {
        'G9': [55, 59, 66, 69, 74], 'Em9': [52, 59, 62, 67, 71], 'C9': [48, 55, 62, 67, 71],
        'Dsus': [50, 57, 62, 67, 69], 'Am9': [45, 52, 59, 64, 71], 'Bm7': [47, 54, 57, 62, 66],
        'D9': [50, 57, 60, 66, 71], 'Em7': [52, 59, 62, 66, 71]
    }
    R = {'G9': 43, 'Em9': 40, 'C9': 36, 'Dsus': 38, 'Am9': 33, 'Bm7': 35, 'D9': 38, 'Em7': 40}
    # 旋律用 A_PHRASE 动机碎片（城市天际线动机）与 B_PHRASE 副线
    mot = T(A_PHRASE, 0)
    secs = [
        (0, 4, ['G9', 'Em9', 'C9', 'Dsus'], 'intro'),
        (4, 4, ['G9', 'G9', 'Em9', 'C9'], 'A1'),
        (8, 4, ['G9', 'Am9', 'Em9', 'Dsus'], 'A2'),
        (12, 4, ['C9', 'Bm7', 'Em7', 'Am9'], 'B1'),
        (16, 4, ['C9', 'Dsus', 'G9', 'Em9'], 'B2'),
        (20, 4, ['G9', 'G9', 'Em9', 'C9'], 'C1'),
        (24, 4, ['C9', 'Bm7', 'Em7', 'Am9'], 'C2'),
        (28, 4, ['C9', 'Dsus', 'G9', 'D9'], 'D1'),
        (32, 4, ['Em9', 'C9', 'Dsus', 'Dsus'], 'loop'),
    ]
    # 钢琴同步切分节奏（beats: 0, 1.5, 3.0, 3.5 的推挡和弦——现代都会感）
    sync_p = [0.0, 1.5, 2.75]
    for b0, nb, prog, tag in secs:
        for i in range(nb):
            key = prog[i]
            tb = (b0 + i) * bar
            vo = C[key]
            rt = R[key]
            # 原声低音提琴 walking/半音符脉冲（非 synth bass）
            m.add(tb, bass(rt, beat * 1.7, vel=0.48, kind='upright'), gain=0.14, pan=-0.04, wet=0.2)
            if tag in ('A2', 'B1', 'B2', 'C1', 'C2'):
                m.add(tb + 2 * beat, bass(rt + (7 if i % 2 == 0 else 12), beat * 1.4, vel=0.42, kind='upright'), gain=0.12, pan=0.04, wet=0.2)
            # 钢琴切分和弦（前奏稀疏，正曲节奏推进）
            offs = [0.0, 2.5] if tag == 'intro' else ([0.0, 1.5, 3.0] if tag in ('D1', 'loop') else sync_p)
            for oi, ob in enumerate(offs):
                vel = 0.50 if oi == 0 else 0.40
                for j, k in enumerate(vo):
                    m.add(tb + ob * beat, piano(k, beat * 0.85, vel=vel, bright=1.05), gain=0.088, pan=0.12 + 0.04 * j, wet=0.28)
            # pizz 弦乐跳音点缀高音反拍（像 ticker 行情轻跳）
            if tag != 'intro':
                for j in range(4):
                    m.add(tb + (j + 0.5) * beat, pluck(vo[-1] + 12 if j % 2 else vo[-2] + 12, beat * 0.25, vel=0.28, kind='pizz'),
                          gain=0.048, pan=-0.28, wet=0.3)
            # shaker 律动与木鱼 click（有机打击乐，无电子鼓）
            if tag not in ('intro', 'D1') or b0 >= 4:
                for j in range(8):
                    m.add(tb + j * 0.5 * beat, shaker(vel=0.20 if j % 2 == 0 else 0.32, dur=0.09, decay=0.022), gain=0.065, pan=0.26, wet=0.15)
            # 弦乐长音铺底（B2/C 高潮加厚）
            if tag not in ('intro', 'D1', 'loop'):
                pg = 0.075 if tag.startswith('B') else (0.095 if tag.startswith('C') else 0.055)
                pad_notes(m, strings, vo[1:4], tb, bar + 0.15, gain=pg, vel=0.38, kind='viola', attack=0.4, release=0.5)

    # 旋律层：A 段用马林巴轻巧点题 M1 动机前半句，C 高潮弦乐接棒完整 A_PHRASE
    m_short = [x for x in mot if x[0] < 8]
    play_phrase(m, marimba, m_short, 4 * bar, beat, gain=0.12, pan=-0.15, wet=0.3, vel=0.48, gate=0.85)
    play_phrase(m, marimba, T(m_short, 12 if False else 0), 8 * bar, beat, gain=0.11, pan=-0.12, wet=0.3, vel=0.46, gate=0.85)
    # B 段钢琴独奏 B_PHRASE 中句（发展感）
    play_phrase(m, piano, T(B_PHRASE[:8], -2), 12 * bar, beat, gain=0.17, pan=0.0, wet=0.34, vel=0.52, gate=0.9, human=0.003)
    play_phrase(m, piano, T(B_PHRASE[8:], -2), 14 * bar, beat, gain=0.17, pan=0.0, wet=0.34, vel=0.54, gate=0.9, human=0.003)
    # C 高潮：小提琴群完整 M1 动机（G 大调）+ 马林巴对位
    play_phrase(m, strings, A_PHRASE, 20 * bar, beat, gain=0.145, pan=0.08, wet=0.38, vel=0.52, kind='violin', gate=0.9)
    play_phrase(m, marimba, T(A_PHRASE, -12), 20 * bar, beat, gain=0.065, pan=-0.2, wet=0.3, vel=0.4, gate=0.8)
    # C2 段回落钢琴接奏
    play_phrase(m, piano, T(A_PHRASE, -5), 24 * bar, beat, gain=0.16, pan=0.04, wet=0.36, vel=0.5, gate=0.9)
    # 一次极轻的镲片滚起势在 C 高潮入口
    m.add(20 * bar, cym_swell(vel=0.3, dur=2.2), gain=0.05, pan=0.0, wet=0.5)
    return m


# ===========================================================================
# 3. gov-night 《夜灯》 夜间办公/批阅文件：孤独而清醒的室内乐循环
#    G 大调转 E 小调色彩，62 BPM，20 bars ≈ 77.4s
# ===========================================================================
def track_gov_night():
    bpm = 62.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=303, ir='chamber', wet=0.36, rms=-19.5)
    d_min = mode_map(D_PHRASE, 67, MAJ, 67, MAJ)
    vo_map = {
        'Gmaj7': [55, 59, 62, 66, 71], 'Em7': [52, 59, 62, 67, 71], 'Cmaj9': [48, 55, 59, 64, 67],
        'Am7': [45, 52, 55, 60, 64], 'Dsus2': [50, 57, 62, 64, 69], 'D7': [50, 57, 60, 66, 69],
        'Bm7': [47, 54, 59, 62, 66]
    }
    prog = ['Gmaj7', 'Em7', 'Cmaj9', 'Dsus2', 'Gmaj7', 'Am7', 'Em7', 'D7', 'Cmaj9', 'Dsus2',
            'Em7', 'Bm7', 'Am7', 'Em7', 'Cmaj9', 'D7', 'Gmaj7', 'Em7', 'Cmaj9', 'Dsus2']
    roots = [vo_map[k][0] - 12 for k in prog]
    for b in range(bars):
        t = b * bar
        vo = vo_map[prog[b]]
        # 稀疏钢琴分解和弦（像夜里翻页的速度，4-6 音/小节，非密集琶音）
        pat = [0, 2, 1, 3, 4] if b % 2 == 0 else [0, 3, 2, 4]
        for j, idx in enumerate(pat):
            m.add(t + (j * 0.8 + 0.05 * (j % 2)) * beat, piano(vo[idx], beat * 2.4, vel=0.36 if j else 0.44, bright=0.88),
                  gain=0.11, pan=0.06 + 0.04 * j, wet=0.44)
        m.add(t, piano(roots[b], bar * 0.95, vel=0.40, bright=0.8), gain=0.12, pan=-0.05, wet=0.35)
        if 4 <= b < 16:
            pad_notes(m, strings, vo[1:4], t, bar + 0.25, gain=0.045, vel=0.3, kind='viola', attack=0.9, release=0.9)
    # 箫声（xiao）远处吹奏 M4 片段（bars 4-12）
    xiao_ph = [(b, k - 12, d * 1.1) for b, k, d in d_min[:8]]
    play_phrase(m, dizi, xiao_ph, 4 * bar, beat, gain=0.13, pan=-0.12, wet=0.48, vel=0.42, kind='xiao', gate=0.95, human=0.006)
    play_phrase(m, dizi, T(xiao_ph[8:] if len(xiao_ph) > 8 else xiao_ph[:6], 0), 9 * bar, beat, gain=0.12, pan=-0.12, wet=0.48, vel=0.4, kind='xiao', gate=0.95)
    # 极少量 celesta 星点
    for t, k in ((2 * bar, 91), (7 * bar, 86), (14 * bar, 91), (17 * bar + 2 * beat, 88)):
        m.add(t, celesta(k, 2.0, vel=0.24), gain=0.045, pan=0.25, wet=0.55)
    return m


# ===========================================================================
# 4. hist-moment 《大潮》 重大历史事件收束曲（不循环）：从凝重记忆走向壮阔定格
#    15 bars @68 BPM ≈ 52.9s + 尾音 ≈ 57s
# ===========================================================================
def track_hist_moment():
    bpm = 68.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 15; dur = bars * bar + 3.2
    m = Mix(dur, loop=False, seed=304, ir='hall', wet=0.38, rms=-18.6)
    # 起 (bars 0-2)：钟声+大鼓+低弦长音（历史厚重感）
    for i, (rt, q) in enumerate([(43, 'min'), (41, 'maj'), (40, 'maj')]):
        ns = chord(rt + 12, q)
        m.add(i * bar, gong(vel=0.38 if i == 0 else 0.26, f0=98.0 + i * 14, dur=6.0), gain=0.09, pan=0.0, wet=0.55)
        pad_notes(m, strings, [x + 12 for x in ns], i * bar, bar * 1.05, gain=0.09, vel=0.38, kind='cello', attack=0.5, release=0.8)
        m.add(i * bar, taiko(vel=0.62, f0=49.0, dur=2.0), gain=0.14, pan=0.0, wet=0.45)
    # 承 (bars 3-7)：G 小调 M1 动机，大提琴与圆号陈述，弦乐铺底
    g_minor_m1 = to_minor_g(A_PHRASE)   # G 自然小调
    prog_b = [(50, 'min'), (46, 'maj'), (48, 'maj'), (43, 'min')]   # Gm, Eb, F, Gm
    for i, (rt, q) in enumerate(prog_b):
        tb = (3 + i) * bar
        ns = chord(rt + 12, q)
        pad_notes(m, strings, ns + [rt + 19], tb, bar + 0.25, gain=0.095, vel=0.44, kind='viola')
        m.add(tb, strings(rt, bar * 0.96, vel=0.48, kind='cello'), gain=0.12, pan=-0.06, wet=0.3)
        m.add(tb, taiko(vel=0.45, f0=55.0, dur=1.4), gain=0.085, pan=0.04, wet=0.42)
    play_phrase(m, strings, T(g_minor_m1, -12), 3 * bar, beat, gain=0.18, pan=0.06, wet=0.4, vel=0.54, kind='cello', gate=0.92)
    # 转 (bars 7-12)：转 G 大调全奏高潮，圆号与小提琴齐奏 M1，铜管与定音鼓推进
    m.add(7 * bar, cym_swell(vel=0.5, dur=3.4), gain=0.11, pan=0.0, wet=0.5)
    prog_c = [(43, 'maj'), (48, 'maj'), (40, 'min'), (50, 'dom7')]   # G, C, Em7-ish, D7
    for i, (rt, q) in enumerate(prog_c):
        tb = (7 + i) * bar
        ns = chord(rt + 12, q)
        pad_notes(m, strings, ns + [x + 12 for x in ns[:2]], tb, bar + 0.22, gain=0.13, vel=0.56, kind='violin', attack=0.25, release=0.6)
        pad_notes(m, brass, [rt + 12, rt + 19], tb, bar * 0.94, gain=0.11, vel=0.55, kind='horn', attack=0.12)
        m.add(tb, brass(rt + 12, bar * 0.8, vel=0.46, kind='trombone', attack=0.1), gain=0.075, pan=-0.15, wet=0.4)
        m.add(tb, taiko(vel=0.78, f0=52.0, dur=1.5), gain=0.15, pan=0.0, wet=0.45)
        m.add(tb + 2.5 * beat, drum_low(f0=60.0, dur=0.6, vel=0.55), gain=0.09, pan=0.05, wet=0.4)
        # 每小节加 choir 铺底（人文史诗感）
        for j, k in enumerate(chord(rt, q)[:3]):
            m.add(tb, choir(k + 12, bar * 0.95, vel=0.36, vowel='ah'), gain=0.06, pan=0.2 - 0.2 * j, wet=0.5)
    play_phrase(m, strings, A_PHRASE, 7 * bar, beat, gain=0.19, pan=0.05, wet=0.38, vel=0.62, kind='violin', gate=0.92)
    play_phrase(m, brass, T(A_PHRASE, -12), 7 * bar, beat, gain=0.15, pan=-0.1, wet=0.4, vel=0.56, kind='horn', gate=0.92)
    # 合 (bars 11-15 + tail)：M4 尾声回落，IV - V7 - I 终止式，末和弦长鸣自然衰减
    coda = [(7 + 4, [48, 55, 60, 64], 'C'), (12, [50, 57, 62, 65], 'D'), (14, [43, 50, 55, 59, 62, 67], 'G')]
    # 第 11-12 小节（0-based 11）做 IV-V，第 13 小节（0-based 13? 用 bar 13）进主和弦
    t_iv = 11 * bar
    pad_notes(m, strings, [55, 60, 64, 67], t_iv, bar * 1.05, gain=0.12, vel=0.5, kind='violin')
    t_v = 12 * bar
    pad_notes(m, strings, [50, 57, 62, 66, 69], t_v, bar * 1.05, gain=0.13, vel=0.52, kind='violin')
    pad_notes(m, brass, [50, 62], t_v, bar * 0.9, gain=0.09, vel=0.48, kind='horn')
    t_i = 13 * bar
    for k in [43, 55, 62, 67, 71, 74]:
        m.add(t_i, strings(k, 6.5, vel=0.48, kind='violin' if k > 60 else 'viola', attack=0.35, release=2.2), gain=0.085, pan=(k - 60) * 0.015, wet=0.52)
        m.add(t_i, piano(k, 5.8, vel=0.44), gain=0.085, pan=(k - 60) * 0.012, wet=0.45)
    m.add(t_i, piano(31, 6.0, vel=0.42), gain=0.14, pan=0.0, wet=0.4)
    m.add(t_i, choir(43, 6.2, vel=0.38, vowel='ah'), gain=0.06, pan=-0.12, wet=0.55)
    m.add(t_i, choir(55, 6.2, vel=0.34, vowel='ah'), gain=0.05, pan=0.12, wet=0.55)
    m.add(t_i, bell(67, 5.5, vel=0.34), gain=0.07, pan=0.08, wet=0.6)
    return m


# ===========================================================================
# 5. intl-war 彻底重编曲《前线》 v3：去掉 74.9% 低频轰鸣，用中音区弦乐战术节奏与号角推进
#    D minor，100 BPM，32 bars = 76.8s（4 大段：战云→推进→激战高潮→代价回落衔接）
# ===========================================================================
def track_intl_war_v3():
    bpm = 100.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 32; dur = bars * bar
    m = Mix(dur, loop=True, seed=306, ir='hall', wet=0.3, rms=-18.8)
    A_dm = mode_map(A_PHRASE, 67, MAJ, 62, MIN)
    B_dm = mode_map(B_PHRASE, 67, MAJ, 62, MIN)
    # 中音区旋律音型（50-69），低频只留给定音鼓重拍而非持续 drone
    ost = {
        'Dm': [50, 57, 62, 57, 53, 57, 62, 65], 'Gm': [55, 62, 58, 62, 55, 58, 62, 67],
        'Bb': [53, 58, 62, 58, 53, 58, 62, 65], 'A7': [52, 57, 61, 64, 57, 61, 64, 69]
    }
    vo = {'Dm': [50, 57, 62, 65], 'Gm': [55, 58, 62, 67], 'Bb': [53, 58, 62, 65], 'A7': [52, 57, 61, 64]}
    prog = (
        ['Dm', 'Dm', 'Gm', 'A7'] +             # 0-4 战云
        ['Dm', 'Gm', 'Bb', 'A7'] * 2 +         # 4-12 推进
        ['Dm', 'Bb', 'Gm', 'A7'] * 2 +         # 12-20 激战高潮
        ['Bb', 'Gm', 'Dm', 'A7'] * 2 +         # 20-28 代价回落
        ['Dm', 'Bb', 'Gm', 'A7']               # 28-32 衔接回环
    )
    for b, key in enumerate(prog):
        tb = b * bar
        sec = 0 if b < 4 else (1 if b < 12 else (2 if b < 20 else 3))
        if sec == 4:
            sec = 3
        ns = ost[key]
        # 中提琴 16 分/8 分战术 ostinato（密而不闷，HP 145Hz 清掉次低音）
        steps = 16 if sec == 2 else 8
        for j in range(steps):
            kk = ns[j % 8]
            vv = (0.46 if j % 4 == 0 else (0.34 if j % 2 == 0 else 0.25)) * (1.0 if sec >= 1 else 0.72)
            m.add(tb + j * (bar / float(steps)), strings(kk, (bar / float(steps)) * 0.78, vel=vv, kind='viola', attack=0.012, release=0.06),
                  gain=0.068 if sec != 2 else 0.076, pan=-0.2, wet=0.22)
        # 低音提琴只在重拍给根音（不持续轰鸣）
        root = vo[key][0] - 12
        if sec >= 1:
            m.add(tb, pluck(root + 12, beat * 0.9, vel=0.52, kind='pizz'), gain=0.12, pan=0.0, wet=0.22)
            if sec in (1, 2):
                m.add(tb + 2.5 * beat, pluck(root + 12 + (7 if b % 2 else 0), beat * 0.7, vel=0.42, kind='pizz'), gain=0.095, pan=0.05, wet=0.22)
        # 打击乐：真底鼓（36）+军鼓（38）+落地鼓少量+军号鼓点节奏
        if sec == 0:
            if b % 2 == 0:
                m.add(tb, kick_soft(vel=0.58, f0=62.0), gain=0.13, pan=0.0, wet=0.28)
                m.add(tb + 1.5 * beat, woodblock(vel=0.35, f0=700), gain=0.07, pan=0.2, wet=0.2)
        elif sec == 1:
            for bt, vel in ((0, 0.72), (1.5, 0.48), (2.5, 0.6), (3.5, 0.4)):
                m.add(tb + bt * beat, kick_soft(vel=vel, f0=60.0), gain=0.12, pan=0.0, wet=0.28)
            for bt in (1, 3):
                m.add(tb + bt * beat, snare(vel=0.34, bright=0.8), gain=0.075, pan=0.12, wet=0.25)
        elif sec == 2:
            m.add(tb, taiko(vel=0.82, f0=55.0, dur=1.3), gain=0.14, pan=-0.05, wet=0.4)
            for bt, vel in ((1.5, 0.55), (2.0, 0.42), (2.5, 0.62), (3.0, 0.52), (3.5, 0.72)):
                m.add(tb + bt * beat, snare(vel=vel, bright=1.1), gain=0.11, pan=0.14, wet=0.26)
            if b % 4 == 0:
                m.add(tb, cym_swell(vel=0.34, dur=1.6), gain=0.065, pan=0.0, wet=0.5)
        else:
            if b % 2 == 0:
                m.add(tb, kick_soft(vel=0.52, f0=60.0), gain=0.1, pan=0.0, wet=0.3)
            m.add(tb, snare(vel=0.2, bright=0.6), gain=0.045, pan=0.12, wet=0.25)
        # 和声层
        pad_notes(m, strings, vo[key][1:], tb, bar + 0.16, gain=(0.065 if sec != 2 else 0.105), vel=0.4 + 0.06 * sec,
                  kind='violin' if sec == 2 else 'viola', attack=0.18 if sec == 2 else 0.35, release=0.4)
        if sec in (1, 2):
            pad_notes(m, brass, [vo[key][1], vo[key][2] - 12 if vo[key][2] - 12 > 45 else vo[key][2]], tb, bar * 0.55, gain=0.075 if sec == 1 else 0.105,
                      vel=0.46 if sec == 1 else 0.58, kind='horn', attack=0.08, release=0.2)

    # 旋律：推进段圆号陈述 A_dm 前句，激战高潮弦乐+小号高八度齐奏完整 A_dm 高潮，回落段独奏钢琴断句
    play_phrase(m, brass, A_dm[:9], 4 * bar, beat, gain=0.13, pan=0.1, wet=0.38, vel=0.52, kind='horn', gate=0.88)
    play_phrase(m, brass, A_dm[9:], 8 * bar, beat, gain=0.135, pan=0.1, wet=0.38, vel=0.54, kind='horn', gate=0.88)
    play_phrase(m, strings, A_dm, 12 * bar, beat, gain=0.17, pan=0.05, wet=0.38, vel=0.62, kind='violin', gate=0.9)
    play_phrase(m, brass, T(A_dm, -12), 12 * bar, beat, gain=0.14, pan=-0.12, wet=0.38, vel=0.58, kind='trumpet', gate=0.88)
    # 高潮后半 B_dm 推向更高情绪
    play_phrase(m, strings, T(B_dm, 12), 16 * bar, beat, gain=0.155, pan=0.06, wet=0.4, vel=0.6, kind='violin', gate=0.9)
    # 代价回落：独奏钢琴冷色 B_dm 下行句，远处圆号余音
    play_phrase(m, piano, T(A_dm[:7], -12), 20 * bar, beat, gain=0.17, pan=0.04, wet=0.46, vel=0.5, gate=0.95, human=0.005)
    play_phrase(m, brass, T(A_dm[:5], -24), 24 * bar, beat, gain=0.09, pan=-0.15, wet=0.48, vel=0.4, kind='horn', gate=0.96)
    play_phrase(m, strings, T(A_dm[-4:], 0), 28 * bar, beat, gain=0.12, pan=0.0, wet=0.4, vel=0.46, kind='viola', gate=0.95)
    return m


# ===========================================================================
# 6. intl-crisis 重编曲《警报》 v3：低频 69.4%→目标 <28%，中音弦乐脉冲+单簧管焦虑动机+钟磬警示
#    C minor，92 BPM，28 bars = 73.04s
# ===========================================================================
def track_intl_crisis_v3():
    bpm = 92.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 28; dur = bars * bar
    m = Mix(dur, loop=True, seed=307, ir='chamber', wet=0.3, rms=-19.0)
    C_ph = mode_map(C_PHRASE, 67, MAJ, 60, MIN)   # C 小调 C 基因（71 起 B4 对应降二级，用 -7 移到 C4 的 C 小调自然调式）
    C_nat = [(b, k, d) for b, k, d in C_ph]
    PAD = {
        'Cm': [48, 55, 60, 63, 67], 'Ab': [44, 51, 56, 60, 63], 'Fm': [53, 56, 60, 63, 68],
        'G7': [55, 59, 62, 65, 67], 'Bbm': [46, 53, 58, 61, 65]
    }
    prog = ['Cm', 'Ab', 'Cm', 'G7', 'Cm', 'Ab', 'Fm', 'G7',
            'Cm', 'Ab', 'Bbm', 'G7', 'Cm', 'Fm', 'Ab', 'G7',
            'Cm', 'Bbm', 'Ab', 'G7', 'Fm', 'Ab', 'G7', 'Cm',
            'Ab', 'Fm', 'Cm', 'G7']
    for b, key in enumerate(prog):
        tb = b * bar
        sec = 0 if b < 4 else (1 if b < 12 else (2 if b < 20 else 3))
        vo = PAD[key]
        # 大提琴中音拨弦脉冲（45-55 区间，不碰 30Hz 次低音）
        pulse_root = vo[0] + 12 if vo[0] < 46 else vo[0]
        offs = [0, 1.5, 2.0, 3.5] if sec in (1, 2) else [0, 2.5]
        for j, ob in enumerate(offs):
            m.add(tb + ob * beat, pluck(pulse_root if j % 2 == 0 else pulse_root + 7, beat * 0.42, vel=0.46 if j == 0 else 0.36, kind='pizz'),
                  gain=0.11 if sec != 2 else 0.125, pan=-0.06, wet=0.24)
        # 弦乐高音紧张持续音（高于 G4=67 不浑浊）与双音摩擦（小二度克制使用一次）
        pad_notes(m, strings, [vo[2] + 12, vo[-1] + 12], tb, bar + 0.2, gain=0.055 + 0.012 * sec, vel=0.34 + 0.04 * sec,
                  kind='violin' if sec == 2 else 'viola', attack=0.6, release=0.6)
        # 钟磬警示信号（每 2 小节一声远处金属钟声）
        if b % 4 == 2 and sec != 3:
            m.add(tb, bell(79 if key != 'G7' else 80, 3.5, vel=0.34), gain=0.065, pan=0.22, wet=0.6)
        if sec == 2:
            # 危机顶点：定音鼓式鼓击在拍点 + 低音圆号短促音型
            for ob in (0, 2.0, 2.75):
                m.add(tb + ob * beat, kick_soft(vel=0.62 if ob == 0 else 0.45, f0=68.0), gain=0.11, pan=0.0, wet=0.3)
            pad_notes(m, brass, [vo[1], vo[2]], tb, bar * 0.42, gain=0.085, vel=0.5, kind='horn', attack=0.06)
        elif sec == 1 and b % 2 == 1:
            m.add(tb, drum_low(f0=70.0, dur=0.5, vel=0.4), gain=0.06, pan=0.0, wet=0.35)
    # 焦虑动机：低音单簧管/单簧管吹 C 基因变奏（bars 4-12 与 20-24）
    play_phrase(m, clarinet, T(C_nat, -12), 4 * bar, beat, gain=0.14, pan=0.08, wet=0.42, vel=0.46, gate=0.88, human=0.004)
    play_phrase(m, strings, C_nat, 12 * bar, beat, gain=0.145, pan=-0.06, wet=0.4, vel=0.52, kind='violin', gate=0.86)
    play_phrase(m, clarinet, T(C_nat[:8], -12), 20 * bar, beat, gain=0.12, pan=0.08, wet=0.46, vel=0.42, gate=0.9)
    # 循环末尾 G7 悬挂音不解决直接引回 Cm
    m.add(27 * bar + 2 * beat, strings(67, bar * 0.8, vel=0.36, kind='violin'), gain=0.07, pan=0.0, wet=0.45)
    return m


# ===========================================================================
# 7. npc-mentor 低音补强包装：复用原版谱面并补温暖大提琴根音（修低频 0% 与整体过轻）
# ===========================================================================
def track_npc_mentor_boost():
    # 延迟导入 tracks_npc（此时已被 patch_modules 替换为 EventMix 版本）
    from tracks_npc import track_npc_mentor
    m = track_npc_mentor()
    bpm = 60.0; beat = 60.0 / bpm; bar = 4 * beat
    # 20 bars 根音（与原曲和声协调的低音区大提琴长弓）
    bass_roots = [41, 38, 46, 36, 41, 38, 43, 48, 41, 38, 36, 41, 43, 38, 46, 43, 41, 38, 36, 41]
    for i, rt in enumerate(bass_roots):
        m.add(i * bar, strings(rt + 12, bar * 0.95, vel=0.32, kind='cello', attack=0.5, release=0.6), gain=0.095, pan=-0.1, wet=0.32)
        m.add(i * bar + 2 * beat, piano(rt + 12, beat * 1.8, vel=0.28), gain=0.075, pan=-0.06, wet=0.36)
    return m


# ===========================================================================
# 8. 五首人物命运影子变奏（与 base 共用同一动机骨架，小调化/冷色配器）
# ===========================================================================
def _minor_shift(notes, tonic_pc):
    """把大调色彩音符中 3/7 级等降半音（通用自然小调映射，tonic 以音高类给）。"""
    # 自然小调音级：0,2,3,5,7,8,10。把输入音符相对 tonic_pc 的音级映射到自然小调
    out = []
    for b, k, d in notes:
        rel = (k - tonic_pc) % 12
        # 常见大调音级 -> 自然小调对应：0->0, 2->2, 4->3, 5->5, 7->7, 9->8, 11->10
        mp = {0: 0, 2: 2, 4: 3, 5: 5, 7: 7, 9: 8, 11: 10, 1: 1, 3: 3, 6: 6, 8: 8, 10: 10}
        nr = mp[rel]
        octv = (k - tonic_pc) // 12
        out.append((b, tonic_pc + octv * 12 + nr, d))
    return out


def track_npc_boss_shadow():
    # 与 npc-boss 完全同一动机 mot（F 大调 A C D F...），小调化为 F 小调（A->Ab, D->Db），速度放慢到 58 BPM
    bpm = 58.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=511, ir='chamber', wet=0.36, rms=-19.5)
    mot_f = [(0, 69, 2), (2, 72, 1), (3, 74, 1), (4, 77, 2), (6, 74, 1), (7, 72, 1),
             (8, 69, 2), (10, 67, 1), (11, 65, 1), (12, 67, 2), (14, 69, 2)]
    mot_fmin = []
    for b, k, d in mot_f:
        # F 大调 -> F 小调：A(69)->Ab(68), D(74)->Db(73), B 系此处只有 G/A/F/C 保持不变（65=F,67=G,72=C）
        nk = 68 if k % 12 == 9 else (73 if k % 12 == 2 else k)
        mot_fmin.append((b, nk, d))
    PAD = {'Fm': [41, 48, 56, 60, 65], 'Db': [37, 44, 53, 56, 61], 'Cm': [36, 48, 55, 60, 63], 'Bbm': [34, 46, 53, 58, 61]}
    prog = ['Fm', 'Db', 'Cm', 'Fm', 'Fm', 'Bbm', 'Cm', 'Fm', 'Db', 'Bbm', 'Fm', 'Cm', 'Fm', 'Db', 'Bbm', 'Cm', 'Fm', 'Cm', 'Db', 'Cm']
    for i, key in enumerate(prog):
        t = i * bar
        ns = PAD[key]
        m.add(t, piano(ns[0], bar * 1.4, vel=0.38), gain=0.13, pan=-0.08, wet=0.4)
        m.add(t + 2 * beat, piano(ns[2], bar * 0.8, vel=0.28), gain=0.09, pan=0.08, wet=0.4)
        if 2 <= i < 16:
            pad_notes(m, strings, ns[1:], t, bar + 0.2, gain=0.06, vel=0.32, kind='cello', attack=0.6, release=0.7)
    # 大提琴主奏原版动机（低八度更有沧桑感），后半句单簧管接答
    play_phrase(m, strings, [(b, k - 12, d * 1.1) for b, k, d in mot_fmin], 2 * bar, beat, gain=0.16, pan=-0.05, wet=0.42, vel=0.46, kind='cello', gate=0.95)
    play_phrase(m, clarinet, [(b, k - 12, d * 1.12) for b, k, d in mot_fmin[:9]], 8 * bar, beat, gain=0.12, pan=0.12, wet=0.45, vel=0.38, gate=0.94)
    play_phrase(m, strings, [(b, k - 12, d * 1.15) for b, k, d in mot_fmin], 13 * bar, beat, gain=0.145, pan=-0.05, wet=0.46, vel=0.44, kind='cello', gate=0.96)
    return m


def track_npc_rival_shadow():
    # 与 npc-rival 同一 F 小调 theme 与倒影 mirror，对抗升级：92 BPM 战术弦乐+低铜管压迫
    bpm = 92.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=512, ir='plate', wet=0.3, rms=-19.0)
    theme = [(0, 68, 2), (2, 72, 1), (3, 73, 1), (4, 77, 2), (6, 73, 1), (7, 72, 1),
             (8, 68, 2), (10, 67, 1), (11, 65, 1), (12, 67, 2), (14, 68, 2)]
    mirror = [(0, 77, 2), (2, 75, 1), (3, 73, 1), (4, 70, 2), (6, 73, 1), (7, 75, 1),
              (8, 77, 2), (10, 75, 1), (11, 73, 1), (12, 72, 2), (14, 70, 2)]
    PADV = {'Fm': [41, 48, 53, 56], 'Db': [37, 44, 49, 53], 'Bbm': [34, 41, 46, 49], 'C': [36, 43, 48, 52]}
    prog = ['Fm', 'Fm', 'Db', 'C', 'Fm', 'Db', 'Bbm', 'C'] * 3
    for i, key in enumerate(prog):
        t = i * bar
        ns = PADV[key]
        for j in range(8):
            m.add(t + j * 0.5 * beat, strings(ns[1] + 12 if j % 2 else ns[1], beat * 0.4, vel=0.4 if j % 2 == 0 else 0.28, kind='viola', attack=0.02, release=0.08),
                  gain=0.065, pan=-0.2, wet=0.24)
        m.add(t, pluck(ns[0] + 12, beat * 0.8, vel=0.45, kind='pizz'), gain=0.11, pan=0.0, wet=0.22)
        pad_notes(m, strings, ns[1:], t, bar + 0.15, gain=0.075, vel=0.4, kind='viola')
        if i % 4 == 3:
            m.add(t + 2 * beat, kick_soft(vel=0.52, f0=60.0), gain=0.1, pan=0.0, wet=0.3)
    play_phrase(m, strings, theme, 4 * bar, beat, gain=0.15, pan=0.1, wet=0.38, vel=0.5, kind='violin', gate=0.9)
    play_phrase(m, strings, mirror, 8 * bar, beat, gain=0.15, pan=-0.1, wet=0.38, vel=0.5, kind='viola', gate=0.9)
    play_phrase(m, brass, T(theme, -12), 12 * bar, beat, gain=0.13, pan=0.08, wet=0.38, vel=0.52, kind='horn', gate=0.88)
    play_phrase(m, strings, theme, 16 * bar, beat, gain=0.14, pan=0.1, wet=0.4, vel=0.48, kind='violin', gate=0.9)
    return m


def track_npc_family_shadow():
    # 与 npc-family 同一 theme（C 大调），转 A 小调色彩：亲人病重/隔阂/聚少离多的秋凉版
    bpm = 60.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=513, ir='chamber', wet=0.4, rms=-19.5)
    theme_c = [(0, 67, 2), (2, 69, 1), (3, 72, 1), (4, 76, 2), (6, 74, 1), (7, 72, 1),
               (8, 69, 2), (10, 67, 1), (11, 64, 1), (12, 62, 2), (14, 67, 2)]
    # C 大调移低 3 半音到 A 大调再自然小调化 A 小调
    to_a = [(b, k - 3, d) for b, k, d in theme_c]
    theme_am = _minor_shift(to_a, 57)  # A4=57? A 小调主音对应 C 移 -3 后 C4=60 -> A3=57；保持原八度结构
    PAD = {'Am': [45, 52, 57, 60, 64], 'F': [41, 48, 53, 57, 60], 'Dm': [38, 50, 57, 62, 65], 'E7': [40, 52, 56, 59, 62]}
    prog = ['Am', 'F', 'Dm', 'E7'] * 5
    for i, key in enumerate(prog):
        t = i * bar
        vo = PAD[key]
        # 稀疏冷钢琴分解和弦
        for j, idx in enumerate([0, 2, 1, 3, 2]):
            m.add(t + j * 0.8 * beat, piano(vo[idx], beat * 2.0, vel=0.36 if j == 0 else 0.28), gain=0.105, pan=0.08, wet=0.42)
        pad_notes(m, strings, vo[1:], t, bar + 0.2, gain=0.05, vel=0.3, kind='viola', attack=0.7, release=0.8)
    # 二胡哀婉陈述同一旋律基因（家依旧在，人心已隔）
    play_phrase(m, erhu, theme_am, 4 * bar, beat, gain=0.145, pan=-0.05, wet=0.42, vel=0.46, gate=0.95)
    play_phrase(m, piano, T(theme_am, 12), 12 * bar, beat, gain=0.13, pan=0.08, wet=0.42, vel=0.44, gate=0.95)
    return m


def track_npc_faction_shadow():
    # 与 npc-faction 同一 D 小调 common 动机：派系倾轧、站队孤立时的暗涌版（74 BPM，A7b9 张力）
    bpm = 74.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 24; dur = bars * bar
    m = Mix(dur, loop=True, seed=514, ir='hall', wet=0.3, rms=-19.2)
    common = [(0, 62, 1.5), (1.5, 65, 0.5), (2, 67, 1), (3, 69, 1),
              (4, 72, 1.5), (5.5, 69, 0.5), (6, 67, 2),
              (8, 65, 1), (9, 67, 1), (10, 69, 1), (11, 70, 1),
              (12, 72, 2), (14, 69, 1), (15, 65, 1)]
    PAD = {'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'Gm': [43, 50, 55, 58], 'A7b9': [45, 52, 58, 61]}
    prog = ['Dm', 'Bb', 'Gm', 'A7b9'] * 6
    for i, key in enumerate(prog):
        t = i * bar
        vo = PAD[key]
        for j in range(6):
            m.add(t + j * (2.0 / 3.0) * beat, strings(vo[1] if j % 2 else vo[0] + 12, beat * 0.5, vel=0.36, kind='cello', attack=0.02, release=0.1),
                  gain=0.065, pan=-0.12, wet=0.25)
        pad_notes(m, strings, vo[1:], t, bar + 0.15, gain=0.075, vel=0.4, kind='viola', attack=0.4)
        if i % 2 == 0:
            m.add(t, drum_low(f0=52.0, dur=0.6, vel=0.45), gain=0.075, pan=0.0, wet=0.36)
    play_phrase(m, brass, T(common, -12), 4 * bar, beat, gain=0.13, pan=0.08, wet=0.4, vel=0.46, kind='horn', gate=0.92)
    play_phrase(m, strings, T(common, 0), 12 * bar, beat, gain=0.145, pan=-0.04, wet=0.4, vel=0.5, kind='violin', gate=0.9)
    play_phrase(m, clarinet, T(common[:8], -12), 20 * bar, beat, gain=0.11, pan=0.1, wet=0.45, vel=0.4, gate=0.92)
    return m


def track_npc_mentor_shadow():
    # 与 npc-mentor 同一 A 动机（箫与大提琴双声，恩师年迈衰病/追忆版，50 BPM 留白）
    bpm = 50.0; beat = 60.0 / bpm; bar = 4 * beat; bars = 20; dur = bars * bar
    m = Mix(dur, loop=True, seed=515, ir='chamber', wet=0.44, rms=-19.6)
    A = [(0, 65, 2), (2, 62, 1), (3, 63, 1), (4, 65, 1.5), (5.5, 67, 0.5), (6, 69, 1), (7, 70, 1),
         (8, 72, 2), (10, 70, 1), (11, 69, 1), (12, 67, 3)]
    # G 小调五声色彩 pad（Ebmaj7, Cm7, Gm7, D7sus）
    CH = [[39, 50, 58, 62, 67], [36, 48, 55, 58, 63], [43, 50, 55, 58, 62], [38, 50, 57, 60, 64],
          [39, 50, 58, 62, 67], [36, 48, 55, 60, 63], [43, 50, 55, 58, 62], [38, 50, 57, 62, 65]]
    for i in range(bars):
        t = i * bar
        ns = CH[i % len(CH)]
        pad_notes(m, strings, ns[1:], t, bar * 1.15, gain=0.048, vel=0.28, kind='cello', attack=1.1, release=1.0)
        m.add(t, piano(ns[0] + 12, bar * 1.2, vel=0.3), gain=0.085, pan=-0.05, wet=0.45)
        if i % 2 == 0:
            m.add(t + 2 * beat, celesta(ns[-1] + 12, 2.5, vel=0.2), gain=0.035, pan=0.22, wet=0.6)
    play_phrase(m, dizi, [(b, k - 12, d * 1.15) for b, k, d in A], 2 * bar, beat, gain=0.135, pan=-0.08, wet=0.5, vel=0.4, kind='xiao', gate=0.96)
    play_phrase(m, erhu, [(b, k - 12, d * 1.12) for b, k, d in A], 10 * bar, beat, gain=0.13, pan=0.08, wet=0.48, vel=0.42, gate=0.96)
    return m


# ===========================================================================
# 9. 七首独立结局曲（每首独立成曲，有完整终止式，不循环）
# ===========================================================================
def track_luomu_legacy():
    """历史留名《山河为名》：G 大调，弦乐+圆号+合唱，宏伟而温暖。"""
    bpm = 72.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 15 * bar + 3.2
    m = Mix(dur, loop=False, seed=601, ir='hall', wet=0.38, rms=-18.6)
    # 引子 2 bars：钢琴+竖琴分解和弦 G - C - G
    for i, ns in enumerate([[55, 59, 62, 67], [53, 57, 60, 64]]):
        arp_bar(m, pluck, ns, i * bar, bar, n=8, gain=0.08, vel=0.42, pan=0.08, kind='harp')
        m.add(i * bar, piano(ns[0] - 12, bar * 1.2, vel=0.42), gain=0.13, pan=-0.05, wet=0.35)
    # 呈示 4 bars（bars 2-6）：D_PHRASE 弦乐+圆号
    ch1 = [[55, 62, 67, 71], [52, 59, 64, 67], [48, 55, 60, 64], [50, 57, 62, 66]]
    for i, vo in enumerate(ch1):
        t = (2 + i) * bar
        pad_notes(m, strings, vo, t, bar + 0.2, gain=0.1, vel=0.46, kind='viola')
        m.add(t, strings(vo[0] - 12, bar, vel=0.42, kind='cello'), gain=0.1, pan=-0.05, wet=0.3)
    play_phrase(m, strings, D_PHRASE, 2 * bar, beat, gain=0.16, pan=0.06, wet=0.38, vel=0.55, kind='violin', gate=0.92)
    # 高潮 6 bars（bars 6-12）：A_PHRASE 全奏 + 圆号 + 合唱 + 鼓点定音
    ch2 = [[48, 55, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64], [50, 57, 62, 66],
           [48, 55, 60, 64], [50, 57, 62, 69]]
    for i, vo in enumerate(ch2):
        t = (6 + i) * bar
        pad_notes(m, strings, vo + [x + 12 for x in vo[:1]], t, bar + 0.2, gain=0.115, vel=0.52, kind='violin', attack=0.3)
        pad_notes(m, brass, [vo[0] + 12, vo[2]], t, bar * 0.9, gain=0.085, vel=0.48, kind='horn')
        for j, k in enumerate(vo[:3]):
            m.add(t, choir(k, bar * 0.95, vel=0.3, vowel='ah'), gain=0.05, pan=-0.2 + 0.2 * j, wet=0.5)
        m.add(t, kick_soft(vel=0.48, f0=56.0), gain=0.085, pan=0.0, wet=0.35)
        arp_bar(m, pluck, vo + [vo[1] + 12], t, bar, n=8, gain=0.05, vel=0.34, pan=0.12, kind='harp')
    play_phrase(m, strings, A_PHRASE[:16], 6 * bar, beat, gain=0.17, pan=0.08, wet=0.38, vel=0.6, kind='violin', gate=0.9)
    play_phrase(m, brass, T(A_PHRASE[:10], -12), 6 * bar, beat, gain=0.12, pan=-0.12, wet=0.4, vel=0.5, kind='horn')
    play_phrase(m, strings, T(D_PHRASE[:8], 0), 10 * bar, beat, gain=0.15, pan=0.08, wet=0.4, vel=0.55, kind='violin')
    # 尾声 4 bars（bars 12-15+尾）：C - D7sus - Gmaj9 终止
    pad_notes(m, strings, [48, 55, 60, 64], 12 * bar, bar * 1.05, gain=0.1, vel=0.44, kind='violin')
    play_phrase(m, piano, D_PHRASE[-5:], 12 * bar, beat, gain=0.16, pan=0.0, wet=0.4, vel=0.5)
    pad_notes(m, strings, [50, 57, 62, 67], 13 * bar, bar * 1.05, gain=0.11, vel=0.46, kind='violin')
    m.add(13 * bar, piano(50, bar, vel=0.44), gain=0.12, pan=0.0, wet=0.35)
    t_i = 14 * bar
    for k in [43, 55, 62, 67, 71, 74]:
        m.add(t_i, strings(k, 7.0, vel=0.46, kind='violin' if k > 60 else 'viola', release=2.4), gain=0.08, pan=(k - 60) * 0.015, wet=0.5)
        m.add(t_i, piano(k, 6.0, vel=0.42), gain=0.075, pan=0.0, wet=0.45)
    m.add(t_i, piano(31, 6.5, vel=0.4), gain=0.13, pan=0.0, wet=0.4)
    m.add(t_i, choir(55, 6.5, vel=0.3, vowel='ah'), gain=0.05, pan=0.0, wet=0.55)
    return m


def track_luomu_success():
    """功成名就《功成身退》：G 大调，钢琴主奏 D 基因 + 弦乐温暖托底，从容收束。"""
    bpm = 74.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 15 * bar + 3.0
    m = Mix(dur, loop=False, seed=602, ir='grand', wet=0.34, rms=-18.6)
    vo = {'G': [55, 59, 62, 67], 'C': [53, 57, 60, 64], 'Em': [52, 55, 59, 64], 'D': [50, 57, 62, 66], 'Am': [52, 57, 60, 64]}
    prog = ['G', 'C', 'G', 'D', 'G', 'Em', 'C', 'D', 'C', 'G', 'Am', 'D', 'C', 'D', 'G']
    roots = [43, 36, 43, 38, 43, 40, 36, 38, 36, 43, 45, 38, 36, 38, 43]
    for i, key in enumerate(prog):
        t = i * bar
        ns = vo[key]
        # 钢琴左手根五 + 右手温暖分解
        m.add(t, piano(roots[i], bar * 0.95, vel=0.45), gain=0.13, pan=-0.06, wet=0.34)
        arp_bar(m, piano, ns, t, bar, n=6, gain=0.08, vel=0.42, pan=0.06, pattern=[0, 1, 2, 3, 2, 1], wet=0.34)
        if 2 <= i < 12:
            pad_notes(m, strings, ns[1:], t, bar + 0.2, gain=0.075, vel=0.4, kind='viola', attack=0.4)
    play_phrase(m, piano, D_PHRASE, 2 * bar, beat, gain=0.2, pan=0.0, wet=0.34, vel=0.58, gate=0.98, human=0.004)
    # 中段圆号高八度轻轻接 D 基因第二句
    play_phrase(m, brass, T(D_PHRASE[4:12], -12), 8 * bar, beat, gain=0.09, pan=0.12, wet=0.42, vel=0.38, kind='horn')
    play_phrase(m, strings, D_PHRASE, 8 * bar, beat, gain=0.11, pan=-0.06, wet=0.4, vel=0.46, kind='violin', gate=0.96)
    play_phrase(m, piano, D_PHRASE[-6:], 12 * bar, beat, gain=0.18, pan=0.02, wet=0.36, vel=0.5, gate=1.0)
    # 末主和弦
    t_i = 14 * bar
    for k in [43, 55, 59, 62, 67]:
        m.add(t_i, piano(k, 6.5, vel=0.46), gain=0.085, pan=(k - 60) * 0.02, wet=0.4)
        if k > 43:
            m.add(t_i, strings(k, 6.8, vel=0.36, kind='violin' if k > 62 else 'viola', release=2.0), gain=0.06, pan=0.0, wet=0.5)
    return m


def track_luomu_ideal():
    """理想实现《初心如愿》：G 大调/清亮五声，竹笛 A 基因 + 竖琴，晨光般的理想主义。"""
    bpm = 76.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 15 * bar + 3.2
    m = Mix(dur, loop=False, seed=603, ir='hall', wet=0.4, rms=-18.8)
    # 竹笛用 A_PHRASE（竹笛谱面原版就移低八度吹 A_PHRASE）
    flute_a = T(A_PHRASE, -12)
    CH = [[55, 59, 62, 67], [48, 55, 60, 64], [52, 55, 59, 64], [50, 57, 62, 67]]
    prog_idx = [0, 1, 2, 3, 0, 1, 2, 3, 1, 0, 2, 3, 1, 3, 0]
    for i, ci in enumerate(prog_idx):
        t = i * bar
        ns = CH[ci]
        arp_bar(m, pluck, ns, t, bar, n=8, gain=0.075, vel=0.42, pan=0.1, kind='harp', pattern=[0, 2, 4 % len(ns), 2, 1, 3, 2, 1] if len(ns) >= 4 else [0, 1, 2, 1])
        if i < 2 or i >= 12:
            m.add(t, piano(ns[0] - 12, bar, vel=0.36), gain=0.1, pan=-0.06, wet=0.35)
        else:
            pad_notes(m, strings, ns, t, bar + 0.2, gain=0.085 if 4 <= i < 12 else 0.06, vel=0.42, kind='violin' if i >= 6 else 'viola')
        if 6 <= i < 12 and i % 2 == 0:
            m.add(t, strings(ns[0] - 12, bar * 0.9, vel=0.36, kind='cello'), gain=0.08, pan=-0.05, wet=0.3)
    play_phrase(m, dizi, flute_a, 1 * bar, beat, gain=0.17, pan=-0.06, wet=0.44, vel=0.54, kind='dizi', gate=0.94, human=0.004)
    # 中段竖琴泛音与弦乐接棒
    play_phrase(m, strings, T(A_PHRASE, 0), 6 * bar, beat, gain=0.13, pan=0.08, wet=0.4, vel=0.5, kind='violin', gate=0.94)
    play_phrase(m, dizi, T(A_PHRASE[:8], 0), 8 * bar, beat, gain=0.155, pan=-0.04, wet=0.46, vel=0.5, kind='xiao', gate=0.95)
    play_phrase(m, dizi, T(A_PHRASE[-6:], -12), 12 * bar, beat, gain=0.15, pan=-0.04, wet=0.48, vel=0.44, kind='xiao', gate=0.98)
    # 终止 G6/9 清亮和弦
    t_i = 14 * bar
    for k in [43, 55, 62, 67, 69, 71, 74]:
        m.add(t_i, pluck(k, 6.5, vel=0.4, kind='harp'), gain=0.065, pan=(k - 62) * 0.025, wet=0.5)
        m.add(t_i, strings(k, 6.5, vel=0.34, kind='violin', release=2.2), gain=0.055, pan=(k - 62) * 0.02, wet=0.55)
    return m


def track_luomu_blocked():
    """改革受阻《壮志未酬》：G 小调，中提琴固定音型与钢琴 C 基因下行，保留余味不强行大团圆。"""
    bpm = 70.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 15 * bar + 3.0
    m = Mix(dur, loop=False, seed=604, ir='chamber', wet=0.36, rms=-19.0)
    # G 小调 C_PHRASE 动机（映射 G 大调 C_PHRASE 到 G 小调 tonic G4=67）
    C_gm = mode_map(C_PHRASE, 67, MAJ, 67, MIN)
    # 和弦：Cm(i) Ab(VI) Fm(iv) D7(V 和声小调) —— G 小调用 Gm Eb Bb D7
    CH = {
        'Gm': [43, 50, 55, 58], 'Eb': [39, 50, 55, 58], 'Bb': [46, 53, 58, 62], 'D7': [38, 50, 57, 61], 'Cm': [36, 48, 55, 60]
    }
    prog = ['Gm', 'Eb', 'Bb', 'D7', 'Gm', 'Cm', 'Eb', 'D7', 'Gm', 'Bb', 'Cm', 'D7', 'Gm', 'Eb', 'Gm']
    for i, key in enumerate(prog):
        t = i * bar
        ns = CH[key]
        m.add(t, strings(ns[0], bar * 0.95, vel=0.42, kind='cello', attack=0.1), gain=0.12, pan=-0.06, wet=0.28)
        # 不安的 8 分音符中音固定音型（后半渐稀）
        if i < 12:
            for j in range(8):
                kk = ns[1 + (j % 3)]
                m.add(t + j * 0.5 * beat, strings(kk, beat * 0.42, vel=0.36 if j % 2 == 0 else 0.27, kind='viola', attack=0.02, release=0.08),
                      gain=0.07, pan=-0.18, wet=0.26)
        pad_notes(m, strings, ns[1:], t, bar + 0.2, gain=0.07 if i < 12 else 0.085, vel=0.38, kind='viola', attack=0.4)
    play_phrase(m, piano, C_gm, 4 * bar, beat, gain=0.18, pan=0.04, wet=0.38, vel=0.52, gate=0.92, human=0.005)
    play_phrase(m, strings, T(C_gm, -12), 8 * bar, beat, gain=0.13, pan=-0.06, wet=0.42, vel=0.46, kind='cello', gate=0.95)
    # 尾声：不解决到“胜利大调”，停在开放 Gm(add9)（带 A 九音留一点未尽之意）
    t_i = 14 * bar
    for k in [43, 55, 58, 62, 69]:
        m.add(t_i, piano(k, 7.0, vel=0.42), gain=0.085, pan=(k - 60) * 0.02, wet=0.45)
        m.add(t_i, strings(k, 7.2, vel=0.34, kind='viola' if k < 62 else 'cello', release=2.4), gain=0.065, pan=0.0, wet=0.5)
    m.add(t_i, bell(67, 6.0, vel=0.24), gain=0.04, pan=0.15, wet=0.6)
    return m


def track_luomu_peak():
    """权力巅峰《高处寒》：D 小调庄严低铜管圣咏 + 远处高音钢琴孤独线条，辉煌中透孤寒。"""
    bpm = 68.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 15 * bar + 3.4
    m = Mix(dur, loop=False, seed=605, ir='grand', wet=0.4, rms=-18.8)
    # D 小调 A 基因（庄严重音落在和弦内音）
    A_dm = mode_map(A_PHRASE, 67, MAJ, 62, MIN)
    CH = {
        'Dm': [50, 57, 62, 65], 'Bb': [46, 53, 58, 62], 'F': [53, 57, 60, 65], 'C': [48, 55, 60, 64], 'A7': [45, 52, 57, 61]
    }
    prog = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Gm' if False else 'Dm', 'Bb', 'A7', 'Bb', 'F', 'C', 'A7', 'Dm', 'Bb', 'Dm']
    for i, key in enumerate(prog):
        t = i * bar
        ns = CH[key]
        # 低铜管合唱块（D3-A3 区间不浑浊）
        pad_notes(m, brass, [ns[1], ns[2], ns[-1]], t, bar * 0.95, gain=0.095 if i < 12 else 0.075, vel=0.48, kind='horn', attack=0.14, release=0.4)
        m.add(t, strings(ns[0], bar * 0.96, vel=0.42, kind='cello'), gain=0.11, pan=-0.04, wet=0.3)
        if i % 2 == 0 and i < 12:
            m.add(t, taiko(vel=0.56, f0=52.0, dur=1.6), gain=0.1, pan=0.0, wet=0.42)
        # 高处孤独钢琴泛音高音（D6 区）每小节一声，与厚重低处对照
        hk = ns[-1] + 24
        m.add(t + (2.5 if i % 2 else 1.5) * beat, piano(hk, 2.2, vel=0.32, bright=1.15), gain=0.085, pan=0.2, wet=0.6)
    # 弦乐在中段接 A_dm 副线，铜管托底
    play_phrase(m, strings, T(A_dm[:10], 0), 4 * bar, beat, gain=0.13, pan=0.06, wet=0.42, vel=0.48, kind='violin', gate=0.95)
    play_phrase(m, piano, T(A_dm, 12), 6 * bar, beat, gain=0.12, pan=0.12, wet=0.52, vel=0.4, gate=0.96)
    play_phrase(m, strings, T(A_dm[-6:], 0), 12 * bar, beat, gain=0.13, pan=0.05, wet=0.45, vel=0.46, kind='violin', gate=0.95)
    # D 小调最终和弦（不加皮卡第三度，留冷峻本色）
    t_i = 14 * bar
    for k in [38, 50, 57, 62, 65, 69]:
        m.add(t_i, strings(k, 7.0, vel=0.4, kind='cello' if k < 50 else 'viola', attack=0.4, release=2.2), gain=0.08, pan=0.0, wet=0.5)
        m.add(t_i, piano(k, 6.0, vel=0.38), gain=0.07, pan=(k - 50) * 0.02, wet=0.45)
    return m


def track_luomu_lonely():
    """孤独退场《灯下独行》：G 小调独奏钢琴 + 极少大提琴，大量留白与呼吸。"""
    bpm = 56.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 14 * bar + 3.5
    m = Mix(dur, loop=False, seed=606, ir='chamber', wet=0.42, rms=-20.0)
    # 极简旋律：用 B_PHRASE 的骨架抽稀成独白短句
    lone = [(0, 67, 2.0), (2, 70, 1.0), (3, 69, 1.0), (4, 67, 3.0), (8, 62, 1.5), (10, 63, 1.5), (12, 67, 4.0)]
    bass_g = [43, 39, 34, 38, 43, 39, 36, 38, 43, 34, 39, 38, 43, 43]
    for i in range(14):
        t = i * bar
        rt = bass_g[i]
        m.add(t, piano(rt, bar * 2.2, vel=0.36), gain=0.13, pan=-0.1, wet=0.42)
        m.add(t + (0.2 if i % 2 else 0.6) * bar, piano(rt + (7 if i % 3 else 3), beat * 2.5, vel=0.24), gain=0.09, pan=0.05, wet=0.45)
        if i in (3, 4, 5, 6, 10, 11):
            m.add(t, strings(50 + (i % 3) * 3, bar * 1.2, vel=0.24, kind='cello', attack=1.0, release=1.1), gain=0.065, pan=-0.2, wet=0.5)
    # 钢琴独白用同一旋律在不同八度重复两次（像自言自语）
    solo1 = [(b, k, d) for b, k, d in lone]
    play_phrase(m, piano, solo1, 1 * bar, beat, gain=0.19, pan=0.05, wet=0.42, vel=0.44, gate=1.05, human=0.012, vel_jitter=0.06)
    solo2 = [(b, k - (2 if b >= 8 else 0), d) for b, k, d in lone]
    play_phrase(m, piano, solo2, 6 * bar, beat, gain=0.18, pan=0.05, wet=0.44, vel=0.42, gate=1.06, human=0.014, vel_jitter=0.06)
    # 尾声极缓的三个低音和弦 Gm - Ebmaj7 - Gm（留白）
    for ti, ns in ((11.5, [55, 58, 62]), (12.6, [51, 58, 62]), (14.0, [43, 50, 58, 62, 69])):
        for j, k in enumerate(ns):
            m.add(ti * bar + j * 0.09 * beat, piano(k, 7.5 - j * 0.3, vel=0.34), gain=0.11, pan=(j - 1.5) * 0.08, wet=0.5)
    return m


def track_luomu_regret():
    """遗憾离去《晚钟遗恨》：大提琴挽歌（低音下行 G-F-Eb-D 动机），沉痛收敛的送别。"""
    bpm = 60.0; beat = 60.0 / bpm; bar = 4 * beat; dur = 14 * bar + 4.0
    m = Mix(dur, loop=False, seed=607, ir='chamber', wet=0.46, rms=-19.8)
    # 挽歌下行低音线（G-F-Eb-D 为核心，扩展到 G 小调）
    lament = [43, 41, 39, 38, 43, 41, 39, 38, 39, 41, 43, 38, 43, 43]
    CH = [
        [55, 58, 62, 67], [58, 62, 65, 70], [51, 58, 63, 67], [50, 57, 62, 65],
        [55, 58, 62, 67], [58, 62, 65, 70], [51, 58, 63, 67], [50, 57, 62, 69],
        [51, 58, 62, 67], [58, 62, 65, 70], [55, 58, 62, 67], [50, 57, 62, 65],
        [55, 58, 62, 67], [43, 50, 55, 58, 62]
    ]
    for i in range(14):
        t = i * bar
        pad_notes(m, strings, CH[i], t, bar * 1.05, gain=0.07, vel=0.34, kind='viola', attack=0.7, release=0.8)
        m.add(t, strings(lament[i], bar * 0.96, vel=0.42, kind='cello', attack=0.18, release=0.4), gain=0.12, pan=-0.06, wet=0.32)
        if i % 2 == 0:
            m.add(t + 2 * beat, bell(lament[i] + 24, 3.0, vel=0.2), gain=0.03, pan=0.22, wet=0.65)
    # 大提琴独奏挽歌主题（D_PHRASE 移低并放慢抽稀，悲伤不嘶吼）
    th = T(D_PHRASE, -19)
    play_phrase(m, strings, [(b, k, d * 1.15) for b, k, d in th[:9]], 1 * bar, beat, gain=0.15, pan=0.06, wet=0.46, vel=0.46, kind='cello', gate=0.98)
    play_phrase(m, strings, [(b, k, d * 1.15) for b, k, d in th[:7]], 5 * bar, beat, gain=0.14, pan=0.06, wet=0.48, vel=0.44, kind='cello', gate=0.98)
    # 竹笛远处送一句 M4 碎片
    play_phrase(m, dizi, T(D_PHRASE[-5:], -24), 8 * bar, beat, gain=0.1, pan=-0.15, wet=0.55, vel=0.34, kind='xiao', gate=0.98)
    # 末和弦 G 小调开放五度（留白给思念）
    t_i = 13 * bar
    for k in [43, 55, 58, 62]:
        m.add(t_i, strings(k, 7.5, vel=0.36, kind='cello' if k < 50 else 'viola', attack=0.6, release=2.6), gain=0.085, pan=(k - 55) * 0.02, wet=0.55)
        m.add(t_i, piano(k, 6.5, vel=0.32), gain=0.07, pan=0.0, wet=0.45)
    return m


# tid -> (module, function, title, loop)
REG = {
    'meet-council': ('tracks_v3', 'track_meet_council', '议程之上', True),
    'econ-market': ('tracks_v3', 'track_econ_market', '脉动之城', True),
    'gov-night': ('tracks_v3', 'track_gov_night', '夜灯', True),
    'hist-moment': ('tracks_v3', 'track_hist_moment', '大潮', False),
    'intl-war': ('tracks_v3', 'track_intl_war_v3', '前线', True),
    'intl-crisis': ('tracks_v3', 'track_intl_crisis_v3', '警报', True),
    'npc-mentor': ('tracks_v3', 'track_npc_mentor_boost', '老教员', True),
    'npc-boss-shadow': ('tracks_v3', 'track_npc_boss_shadow', '引路人·夜雨', True),
    'npc-rival-shadow': ('tracks_v3', 'track_npc_rival_shadow', '对头·逆转', True),
    'npc-family-shadow': ('tracks_v3', 'track_npc_family_shadow', '灯下·凉秋', True),
    'npc-faction-shadow': ('tracks_v3', 'track_npc_faction_shadow', '派系·暗涌', True),
    'npc-mentor-shadow': ('tracks_v3', 'track_npc_mentor_shadow', '老教员·秋深', True),
    'luomu-legacy': ('tracks_v3', 'track_luomu_legacy', '山河为名', False),
    'luomu-success': ('tracks_v3', 'track_luomu_success', '功成身退', False),
    'luomu-ideal': ('tracks_v3', 'track_luomu_ideal', '初心如愿', False),
    'luomu-blocked': ('tracks_v3', 'track_luomu_blocked', '壮志未酬', False),
    'luomu-peak': ('tracks_v3', 'track_luomu_peak', '高处寒', False),
    'luomu-lonely': ('tracks_v3', 'track_luomu_lonely', '灯下独行', False),
    'luomu-regret': ('tracks_v3', 'track_luomu_regret', '晚钟遗恨', False),
}

import tracks_a_plus as _ta_plus
REG.update(_ta_plus.REG_EXTRA)

