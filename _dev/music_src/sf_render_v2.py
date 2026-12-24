# -*- coding: utf-8 -*-
"""HX 配乐离线采样渲染器 v2（多声部连续时间线 + 表情与踏板 + 声部校准混音）。

与 v1 (sf_render.py) 的差别：
1. v1 逐音符在 0 通道孤立渲染、每次 sounds_off，导致无和弦共振/无连奏/无踏板；
   v2 按 (是否鼓, program, 力度gain, pan, wet, key(鼓)) 分组，在独立时间线上
   连续调度 noteon/noteoff（同组复调重叠自然发声），再按组增益混入总线。
2. 加入 CC11 表情包络（慢起渐强收缓）、CC1 调制渐入、5.3Hz 轻揉弦 pitchbend LFO、
   钢琴 CC64 延音踏板窗口，消除直愣愣的合成持续音与机械伴奏。
3. 支持 t_range=(t0,t1) 切出子乐章独立成曲（如把 luomu 七段拼接拆成 7 首独立结局曲）。
"""
import os, sys, time, math
import numpy as np
import tinysoundfont
from scipy.io import wavfile
from scipy import signal as spsig


def _shelf_sos(f0, gain_db, S=0.7, kind='low'):
    """RBJ biquad shelf filter -> SOS row."""
    A = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * f0 / SR
    alpha = math.sin(w0) / 2.0 * math.sqrt((A + 1.0 / A) * (1.0 / S - 1.0) + 2.0)
    cw = math.cos(w0)
    sq = 2.0 * math.sqrt(A) * alpha
    if kind == 'low':
        b0 = A * ((A + 1) - (A - 1) * cw + sq)
        b1 = 2 * A * ((A - 1) - (A + 1) * cw)
        b2 = A * ((A + 1) - (A - 1) * cw - sq)
        a0 = (A + 1) + (A - 1) * cw + sq
        a1 = -2 * ((A - 1) + (A + 1) * cw)
        a2 = (A + 1) + (A - 1) * cw - sq
    else:
        b0 = A * ((A + 1) + (A - 1) * cw + sq)
        b1 = -2 * A * ((A - 1) + (A + 1) * cw)
        b2 = A * ((A + 1) + (A - 1) * cw - sq)
        a0 = (A + 1) - (A - 1) * cw + sq
        a1 = 2 * ((A - 1) - (A + 1) * cw)
        a2 = (A + 1) - (A - 1) * cw - sq
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]])


# 各声部采样自带次低频清理（防止多轨叠加产生 <120Hz 浑浊）
GROUP_HP = {48: 145.0, 49: 100.0, 42: 62.0, 89: 105.0, 91: 120.0, 52: 85.0, 53: 100.0, 60: 95.0, 71: 180.0, 73: 200.0, 75: 200.0}


def master_polish(audio, rms_db=-19.0, ls_db=-4.5, ls_freq=165.0, hs_db=2.0, hs_freq=2800.0):
    """母带 EQ（低架收敛低频、高架补存在感）+ 响度归一 + 软限幅（峰值约 -1.3dBFS）。"""
    sos = np.vstack([_shelf_sos(ls_freq, ls_db, 0.72, 'low'), _shelf_sos(hs_freq, hs_db, 0.7, 'high')])
    y = spsig.sosfilt(sos, audio.astype(np.float64), axis=0)
    target = 10.0 ** ((rms_db - 1.2) / 20.0)
    y *= target / (float(np.sqrt(np.mean(y ** 2))) + 1e-12)
    # soft knee above 0.70, hard ceiling ~0.86 (-1.3dBFS)
    thr = 0.68
    mag = np.abs(y)
    over = mag > thr
    y = np.where(over, np.sign(y) * (thr + (0.86 - thr) * np.tanh((mag - thr) / (0.86 - thr))), y)
    # 限幅后复校一次 RMS（限幅只轻微压低 RMS）
    r2 = float(np.sqrt(np.mean(y ** 2))) + 1e-12
    y *= target / r2
    peak = float(np.max(np.abs(y))) + 1e-12
    if peak > 0.89:
        y *= 0.89 / peak
    return y.astype(np.float32)

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import engine
from engine import SR
REAL_MIX = engine.Mix   # patch_modules() 会把 engine.Mix 换成 EventMix，须提前留存真实混音类
import render as R
from sf_render import patch_modules, map_event, SFRenderer as _V1Ref

SF2_DEFAULT = os.path.join(HERE, '_vendor', 'GeneralUser.sf2')
OUT_DIR = os.path.abspath(os.path.join(HERE, '..', '..', 'music'))
WAV_DIR = os.path.join(HERE, '_wav_v2')

# 持续类乐器（需要 CC11 呼吸包络与揉弦）
SUSTAIN_PROGS = {48, 42, 41, 40, 49, 89, 91, 71, 73, 75, 60, 56, 57, 58, 52, 53, 110, 116}
# 需要揉弦但比弦乐稍弱的乐器
VIB_PROGS = {48, 42, 49, 71, 73, 75, 110, 60, 56, 57}
# 踏板类键盘
PEDAL_PROGS = {0, 1, 2, 3, 46, 107, 106, 15}


class ContinuousVoiceRenderer(object):
    def __init__(self, sf2=SF2_DEFAULT):
        self.synth = tinysoundfont.Synth(samplerate=SR)
        self.sfid = self.synth.sfload(sf2, gain=0.0, max_voices=256)
        self.ref_rms = {}   # (is_drum, prog, key_ref) -> rms at vel=88

    def _select(self, ch, is_drum, prog):
        if is_drum:
            self.synth.program_select(ch, self.sfid, 128, 0, True)
        else:
            self.synth.program_select(ch, self.sfid, 0, int(prog), False)

    def _reset_cc(self, ch):
        s = self.synth
        for cc, v in ((7, 112), (10, 64), (11, 100), (1, 0), (64, 0), (91, 0), (93, 0), (65, 0)):
            s.control_change(ch, cc, v)
        s.pitchbend(ch, 8192)

    def ref_level(self, is_drum, prog, key):
        ck = (bool(is_drum), int(prog), int(key))
        if ck in self.ref_rms:
            return self.ref_rms[ck]
        ch = 9 if is_drum else 0
        self.synth.sounds_off()
        self._select(ch, is_drum, prog)
        self._reset_cc(ch)
        s = self.synth
        k = int(max(24, min(96, key)))
        s.noteon(ch, k, 88)
        n1 = int(0.9 * SR)
        raw = s.generate(n1)
        s.noteoff(ch, k)
        raw2 = s.generate(int(0.25 * SR))
        arr = np.frombuffer(bytes(raw) + bytes(raw2), dtype=np.float32).reshape(-1, 2)
        rms = float(np.sqrt(np.mean(arr[:, 0] ** 2 + arr[:, 1] ** 2))) + 1e-9
        s.sounds_off()
        self.ref_rms[ck] = rms
        return rms

    def render_group(self, items, total_dur, loop):
        """items: list of event dicts (same prog/gain/pan/wet). Returns stereo (N,2) at gain=1."""
        N = int(round(total_dur * SR))
        ch = 9
        self.synth.sounds_off()
        is_drum = items[0]['is_drum']
        prog = items[0]['prog']
        ch = 9 if is_drum else 0
        self._select(ch, is_drum, prog)
        self._reset_cc(ch)
        s = self.synth

        # Build note list: (t_on, t_off, key, midi_vel, orig_vel)
        notes = []
        sustain_prog = (not is_drum) and (prog in SUSTAIN_PROGS)
        for e in items:
            t_on = max(0.0, e['t'])
            if t_on >= total_dur:
                continue
            hold = max(0.05, e['hold'])
            if sustain_prog:
                hold = hold * 1.035 + 0.025   # legato overlap
            else:
                hold = hold * 1.0
            key = e['key'] if e['key'] is not None else 60
            # 弦乐群降低最低八度的浑浊度时由 score 自己定音区，这里不改 pitch
            mv = int(max(22, min(124, round(22 + e['vel'] * 96))))
            # 持续和弦类避免过长 hold 无限延音：封顶 14s（配合踏板/乐句呼吸）
            if not is_drum and prog not in (14, 119) and hold > 16.0:
                hold = 16.0
            notes.append((t_on, t_on + hold, int(key), mv, float(e['vel'])))
        notes.sort(key=lambda x: x[0])
        if not notes:
            return np.zeros((N, 2), dtype=np.float32)

        # 10ms 控制网格（保留 10ms 级节奏精度，避免 50ms 量化导致的和弦松散）
        hop = int(0.01 * SR)
        dt_b = 0.01
        n_blocks = int(math.ceil(total_dur / dt_b)) + 2
        on_at, off_at = {}, {}
        for ton, toff, key, mv, _ in notes:
            b0 = int(round(ton / dt_b))
            b1 = max(b0 + 1, int(round(toff / dt_b)))
            on_at.setdefault(b0, []).append((key, mv))
            off_at.setdefault(b1, []).append((key, mv))

        # Expression smoothing & vibrato state
        active = {}   # key -> (vel, t_on)
        cc11 = 92.0
        cc1 = 0.0
        phase = 0.0
        last_pedal = -1
        rendered_parts = []

        pedal_mode = (not is_drum) and (prog in PEDAL_PROGS)
        for b in range(n_blocks):
            t_b = b * dt_b
            # offs first
            for key, _ in off_at.get(b, ()):
                if key in active:
                    try: s.noteoff(ch, key)
                    except Exception: pass
                    active.pop(key, None)
            for key, mv in on_at.get(b, ()):
                # slight timing humanize handled per note via deterministic jitter ±3ms? keep grid clean to avoid chord smear
                if key in active:
                    # overlapping same pitch: turn previous off first
                    try: s.noteoff(ch, key)
                    except Exception: pass
                s.noteon(ch, key, mv)
                active[key] = (mv, t_b)
            # CC11 target from active velocities
            if sustain_prog and active:
                avg_v = sum(v[0] for v in active.values()) / len(active)
                # slow swell based on time since oldest active onset
                age = t_b - min(v[1] for v in active.values())
                swell = 0.82 + 0.18 * min(1.0, age / 1.4)
                target_cc11 = (58.0 + avg_v * 0.52) * swell
            elif active:
                target_cc11 = 108.0
            else:
                target_cc11 = 76.0
            cc11 += (target_cc11 - cc11) * 0.08
            if b % 2 == 0:
                s.control_change(ch, 11, int(max(40, min(127, round(cc11)))))

            # Vibrato: CC1 + subtle pitchbend LFO (5.3 Hz, +-9 cents => ~+-368 units @ 2 semi range)
            if sustain_prog and active:
                oldest = min(v[1] for v in active.values())
                age = t_b - oldest
                ramp = max(0.0, min(1.0, (age - 0.25) / 0.85))
                target_cc1 = 62 * ramp
                cc1 += (target_cc1 - cc1) * 0.15
                phase += 2 * math.pi * 5.3 * dt_b
                pb = int(round(8192 + 300 * ramp * math.sin(phase)))
                if b % 3 == 0:
                    s.control_change(ch, 1, int(round(cc1)))
                    s.pitchbend(ch, pb)
            elif cc1 > 0.5 or b % 30 == 0:
                cc1 *= 0.6
                s.control_change(ch, 1, int(round(cc1)))
                s.pitchbend(ch, 8192)

            # Piano/pluck sustain pedal: lift for 40ms every 1.6s window to change harmony cleanly
            if pedal_mode and active:
                in_lift = (t_b % 1.6) < 0.045 and ((t_b % 1.6) > 0.002)
                pval = 0 if in_lift else 112
                if pval != last_pedal:
                    s.control_change(ch, 64, pval)
                    last_pedal = pval
            elif pedal_mode and last_pedal != 0:
                s.control_change(ch, 64, 0)
                last_pedal = 0

            rendered_parts.append(s.generate(hop))

        # release all and render short tail (2.5s or 4s for bells)
        for key in list(active.keys()):
            s.noteoff(ch, key)
        tail_secs = 2.5 if (not is_drum and prog not in (14, 119)) else 4.5
        tail_chunks = [s.generate(int(0.25 * SR)) for _ in range(int(tail_secs / 0.25))]
        s.control_change(ch, 64, 0)
        s.pitchbend(ch, 8192)
        s.sounds_off()

        full = np.frombuffer(b''.join(rendered_parts) + b''.join(tail_chunks), dtype=np.float32).reshape(-1, 2)
        out = np.zeros((N, 2), dtype=np.float32)
        L = min(N, len(full))
        out[:L] = full[:L]
        # circular wrap tail back onto start for seamless loop
        rem = len(full) - N
        if rem > 0 and loop:
            pos = 0
            while pos < rem:
                take = min(N - pos, rem - pos)
                out[pos:pos + take] += full[N + pos:N + pos + take]
                pos += take
        return out


def prepare_events(tid, t_range=None):
    mods, _ = patch_modules()
    reg_entry = getattr(mods.get('tracks_v3'), 'REG', {}).get(tid) or R.REG.get(tid)
    if reg_entry is None:
        raise KeyError('unknown track id: %s' % tid)
    modname, fn_name, title, loop = reg_entry
    em = getattr(mods[modname], fn_name)()
    evs = []
    t0_win, t1_win = (t_range if t_range is not None else (0.0, em.dur))
    dur = (t1_win - t0_win) if t_range is not None else em.dur
    for e in em.events:
        if e['t'] < t0_win - 0.01 or e['t'] >= t1_win - 0.01:
            continue
        is_drum, prog, key, hold, _tail, _lr = map_event(e)
        if e['fn'] == 'cym_swell':
            # map_event 把 cym_swell 映到 119（Synth Drum），改为鼓组 52 号中国镲更自然
            is_drum, prog, key = True, 52, 52
        elif is_drum and key is None:
            # map_event 的鼓分支把 GM 打击乐键号放在 prog（41 floor tom / 36 kick / 38 snare 等）
            key = int(prog)
        ne = dict(t=e['t'] - t0_win, dur=e['dur'], hold=hold,
                  vel=e['vel'], gain=e['gain'], pan=e['pan'], wet=e['wet'] if e['wet'] is not None else em.wet,
                  fn=e['fn'], kind=e['kind'], is_drum=is_drum, prog=prog, key=key)
        # 以谱面音符时长为准；自然延音乐器（钟、锣等 let_ring=True）给足鸣响空间不提前掐断
        ne['hold'] = e['dur']
        if _lr and not is_drum:
            ne['hold'] = max(e['dur'], min(7.0, float(_tail or 3.0)))
        evs.append(ne)
    return evs, float(dur), bool(loop if t_range is None else False), title, em


def add_group_stereo(real, buf_g, scale, pan, wet, loop):
    N = real.N
    L = min(N, len(buf_g))
    if L <= 0: return
    wpan = max(-1.0, min(1.0, pan))
    ang = (wpan + 1.0) * math.pi * 0.25
    gl = math.cos(ang) * scale
    gr = math.sin(ang) * scale
    seg = buf_g[:L]
    # buf_g already contains stereo samples from synth; apply pan balance gently around stereo image
    pan_gl = (1.0 - max(0.0, wpan)) * scale
    pan_gr = (1.0 + min(0.0, wpan)) * scale
    # Use cos/sin law on mono sum, plus side preserved
    mid = (seg[:, 0] + seg[:, 1]) * 0.5
    side = (seg[:, 0] - seg[:, 1]) * 0.5
    Lc = (mid * (gl * 1.414)) + side * 0.9
    Rc = (mid * (gr * 1.414)) - side * 0.9
    w = wet if wet is not None else real.wet
    # straight placement with circular wrap for loops (notes at t<0 not present since shifted)
    real.dry[:L, 0] += Lc[:L]
    real.dry[:L, 1] += Rc[:L]
    if w > 0:
        real.send[:L, 0] += Lc[:L] * w
        real.send[:L, 1] += Rc[:L] * w


def render_track_v2(tid, out_id=None, t_range=None, loop_override=None, out_dir=None, wav_dir=None,
                    rms_db=-19.0, renderer=None, log=print, cadence_chords=None,
                    ls_db=-4.5, hs_db=2.0, title_override=None):
    t_start = time.time()
    evs, dur, loop, title, em = prepare_events(tid, t_range)
    if loop_override is not None:
        loop = bool(loop_override)
    # optional appended tonic cadence chord at end of a sliced ending piece
    extra = []
    if cadence_chords:
        # cadence_chords = list of midi notes held for last bar
        c_dur = cadence_chords.get('dur', 4.2)
        for m in cadence_chords['notes']:
            extra.append(dict(t=dur - c_dur * 0.62, dur=c_dur, hold=c_dur, vel=cadence_chords.get('vel', 0.52),
                              gain=0.12, pan=-0.05 + 0.05 * (m % 3), wet=0.45, fn='strings', kind='viola',
                              is_drum=False, prog=48, key=m))
            extra.append(dict(t=dur - c_dur * 0.62, dur=c_dur, hold=c_dur, vel=0.5,
                              gain=0.09, pan=0.0, wet=0.4, fn='brass', kind='horn',
                              is_drum=False, prog=60, key=m - 12 if m > 55 else m))
        dur = dur + 2.6   # extra tail room for natural decay
    N = int(round(dur * SR))
    real = REAL_MIX(dur=dur, loop=loop, seed=1, ir=em.ir_kind or 'hall', wet=em.wet, rms=rms_db)

    # also include score raw FX signals (non-SF elements like synth drums thunder) inside t_range
    t0_win = t_range[0] if t_range is not None else 0.0
    for rw in em.raws:
        if rw['t'] < t0_win - 0.05: continue
        real.add(rw['t'] - t0_win, rw['sig'], rw['gain'], rw['pan'], rw['wet'])

    # group by coarse (is_drum, prog, gain_bucket, pan_bucket, wet_bucket, key_if_drum)
    # gain 桶 0.04 步长、pan 桶 0.25 步长、wet 桶 0.1 步长：防止微差产生上百个全曲渲染组
    def gkey_of(e):
        gb = round(e['gain'] / 0.04)
        pb = round(max(-1.0, min(1.0, e['pan'])) * 4.0)
        wb = round(max(0.0, min(1.0, e['wet'])) * 10.0)
        if e['is_drum']:
            return (True, int(e['key']), gb, pb, wb, int(e['key']))
        return (False, int(e['prog']), gb, pb, wb, 0)
    groups = {}
    for e in list(evs) + list(extra):
        groups.setdefault(gkey_of(e), []).append(e)

    if renderer is None:
        renderer = ContinuousVoiceRenderer()
    n_ev = 0
    for gk, items in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        if gk[0]:
            # 鼓组：gk[1] 直接是 GM 鼓键（group 内 key 一致），按该键校准参考响度
            ref = renderer.ref_level(True, 0, gk[5])
        else:
            mean_key = int(np.median([x['key'] if x['key'] is not None else 60 for x in items]))
            ref = renderer.ref_level(False, gk[1], mean_key)
        buf = renderer.render_group(items, dur, loop)
        # 分组次低频高通，减少低音堆积与手机外放浑浊
        hp_f = (58.0 if gk[5] in (36, 41, 43, 35) else 30.0) if gk[0] else GROUP_HP.get(gk[1], 35.0)
        if hp_f > 30.0:
            buf = spsig.sosfilt(spsig.butter(2, hp_f, 'high', fs=SR, output='sos'), buf, axis=0).astype(np.float32)
        mean_gain = float(np.mean([x['gain'] for x in items]))
        # 参考 RMS 对应 vel=88(mv~90)，把 e['vel'] 与 mv 的增益差也计入比例
        scale = mean_gain / max(ref, 1e-6) * 0.014
        # write into real at offset 0 (buf already aligned to t=0 of track); 用桶中心值还原 pan/wet
        L = min(N, len(buf))
        wpan = max(-1.0, min(1.0, gk[3] / 4.0))
        ang = (wpan + 1.0) * math.pi * 0.25
        # 用 buf 实际有效响度对 ref 估计做一次有界修正（0.7~1.4），补偿 CC11/CC1/揉弦带来的偏差
        seg_rms = float(np.sqrt(np.mean(buf[:L] ** 2))) + 1e-9
        exp_rms = ref * (0.72 if not gk[0] else 0.55)
        corr = max(0.7, min(1.4, exp_rms / seg_rms))
        scale *= corr
        gl = math.cos(ang) * 1.414 * scale
        gr = math.sin(ang) * 1.414 * scale
        real.dry[:L, 0] += buf[:L, 0] * gl
        real.dry[:L, 1] += buf[:L, 1] * gr
        w = max(0.0, min(1.0, gk[4] / 10.0))
        if w > 0:
            real.send[:L, 0] += buf[:L, 0] * gl * w
            real.send[:L, 1] += buf[:L, 1] * gr * w
        n_ev += len(items)

    if loop:
        audio = real.finish(fade_out=0.0, fade_in=0.0)
        audio = R.circular_crossfade(audio, k=1024)
        audio = master_polish(audio, rms_db=rms_db, ls_db=ls_db, hs_db=hs_db)
        # EQ/限幅后首尾做 40ms 等功率接缝平滑，保证浏览器 loop 无咔哒
        k = 1764
        t = np.arange(k) / float(k)
        audio[:k] = audio[:k] * (0.5 - 0.5 * np.cos(np.pi * t))[:, None] + audio[-k:] * (0.5 + 0.5 * np.cos(np.pi * t))[:, None]
        audio = audio[:-k]
    else:
        audio = real.finish(fade_out=0.0, fade_in=0.06)
        audio = master_polish(audio, rms_db=rms_db, ls_db=ls_db, hs_db=hs_db)
        fo = 3.0 if not cadence_chords else 3.6
        nf = int(fo * SR)
        audio[-nf:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(nf) / nf))[:, None].astype(np.float32)
        audio = audio[:-int(0.35 * SR)]

    out_id = out_id or tid
    out_dir = out_dir or OUT_DIR
    wav_dir = wav_dir or WAV_DIR
    os.makedirs(out_dir, exist_ok=True); os.makedirs(wav_dir, exist_ok=True)
    wavp = os.path.join(wav_dir, out_id + '.wav')
    mp3p = os.path.join(out_dir, out_id + '.mp3')
    wavfile.write(wavp, SR, (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16))
    lic = '原创谱面编曲 QoderCN，采样音源 GeneralUser GS v1.47.1（S. Christian Collins，GeneralUser GS License v2.0），tinysoundfont 多声部连续渲染 v2'
    meta_title = title_override or (out_id if out_id.startswith('luomu-') else title)
    subprocess_cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', wavp, '-codec:a', 'libmp3lame', '-b:a', '160k',
                      '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
                      '-metadata', 'title=' + meta_title,
                      '-metadata', 'artist=' + ('QoderCN（原创配乐·采样音源渲染）'),
                      '-metadata', 'album=红线之上 原创配乐', '-metadata', 'date=2026',
                      '-metadata', 'comment=' + lic, mp3p]
    import subprocess
    subprocess.check_call(subprocess_cmd)
    # verify stats
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3p, '-f', 'f32le', '-ac', '2', '-ar', '22050', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    mono = x.mean(axis=1)
    dsec = len(mono) / 22050.0
    rms_db_out = round(20 * np.log10(np.sqrt(np.mean(mono ** 2)) + 1e-9), 2)
    peak_db = round(20 * np.log10(np.max(np.abs(x)) + 1e-9), 2)
    side_mid = round(20 * np.log10((np.sqrt(np.mean(((x[:,0]-x[:,1])*0.5)**2))+1e-9)/(np.sqrt(np.mean(mono**2))+1e-9)), 2)
    n1 = int(dsec)
    fr = np.array([np.sqrt(np.mean(mono[i*22050:(i+1)*22050]**2)) for i in range(max(1, n1))])
    dyn = float(np.percentile(20*np.log10(fr+1e-9), 90) - np.percentile(20*np.log10(fr+1e-9), 10))
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    frq = np.fft.rfftfreq(len(mono), 1 / 22050.0)
    low200 = round(float(spec[frq < 200].sum() / (spec.sum() + 1e-12) * 100), 1)
    cent = round(float((frq * spec).sum() / (spec.sum() + 1e-12)), 0)
    info = dict(id=out_id, dur=round(dsec, 2), rmsDb=round(float(rms_db_out), 2), peakDb=round(float(peak_db), 2), sideMidDb=float(side_mid),
                dynP90P10=round(dyn, 2), low200Pct=low200, centroidHz=cent, sizeKB=round(os.path.getsize(mp3p)/1024, 1),
                groups=len(groups), notes=n_ev, renderSec=round(time.time() - t_start, 2))
    log('[%s] v2 rendered %s' % (out_id, info))
    return info


if __name__ == '__main__':
    import argparse, json
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--out-dir', default=None)
    args = ap.parse_args()
    rr = ContinuousVoiceRenderer()
    res = []
    for tid in (args.ids or ['shanhe']):
        res.append(render_track_v2(tid, out_dir=args.out_dir, renderer=rr))
    print(json.dumps(res, ensure_ascii=False))
