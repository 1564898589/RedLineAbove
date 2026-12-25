# -*- coding: utf-8 -*-
"""Re-render the original 26 compositions with a sampled SoundFont (GeneralUser GS).

The composition modules (tracks_*.py / common.py) stay untouched: their
instrument functions and Mix are monkeypatched into lightweight note-event
collectors, then every note is rendered offline from the SoundFont with
per-note peak calibration so the original score's dynamics/balance survive.
"""
import argparse, importlib, json, os, subprocess, sys, time
import numpy as np
import tinysoundfont
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import engine
from engine import SR

REAL_MIX = engine.Mix

SF2 = os.environ.get('HX_SF2') or r'C:\Users\syy\AppData\Local\Temp\sfdl\package\GeneralUser.sf2'
OUT_DIR = os.path.join(REPO, 'music')
WAV_DIR = os.path.join(HERE, '_wav')
os.makedirs(WAV_DIR, exist_ok=True)

AUTHOR = 'QoderCN（原创配乐·采样音源渲染）'
LICENSE = ('原创谱面与编曲：QoderCN 为《红线之上》专门创作（2026-12-20）；'
           '乐器采样音源：GeneralUser GS v1.47.1 SoundFont（S. Christian Collins，'
           'GeneralUser GS License v2.0，允许免费使用、修改与再分发，需保留署名与许可证）。'
           '配乐由 tinysoundfont 离线渲染，不含任何采样库现成商业曲目。')


class Ev(object):
    __slots__ = ('fn', 'pitch', 'dur', 'vel', 'kind', 'kw')

    def __init__(self, fn, pitch=None, dur=1.0, vel=0.6, kind=None, kw=None):
        self.fn = fn; self.pitch = pitch; self.dur = dur; self.vel = vel
        self.kind = kind; self.kw = kw or {}


PITCH_FNS = ['piano', 'celesta', 'bell', 'marimba', 'strings', 'pad_synth', 'brass',
             'clarinet', 'dizi', 'accordion', 'choir', 'pluck', 'erhu', 'bass']


def pitch_stub(name):
    def stub(*args, **kw):
        m = args[0] if len(args) > 0 else kw.get('m', 60)
        dur = args[1] if len(args) > 1 else kw.get('dur', 1.0)
        vel = args[2] if len(args) > 2 else kw.get('vel', 0.6)
        kind = args[3] if len(args) > 3 else kw.get('kind')
        if kind is None:
            kind = kw.get('vowel')
        return Ev(name, m, dur, vel, kind, kw)
    return stub


def _mk_drum(name, sig):
    def stub(*args, **kw):
        vals = {}
        for i, nm in enumerate(sig):
            if i < len(args):
                vals[nm] = args[i]
            elif nm in kw:
                vals[nm] = kw[nm]
            elif nm == 'seed':
                vals[nm] = 0
            else:
                vals[nm] = None
        dur = vals.get('dur') if vals.get('dur') is not None else 0.5
        vel = vals.get('vel') if vals.get('vel') is not None else 0.6
        return Ev(name, None, dur, vel, None, vals)
    return stub


DRUM_SIGS = {
    'drum_low': ['f0', 'dur', 'vel', 'decay', 'click', 'seed'],
    'taiko': ['vel', 'f0', 'dur', 'seed'],
    'kick_soft': ['vel', 'f0', 'dur', 'seed'],
    'snare': ['vel', 'dur', 'tone', 'decay', 'bright', 'seed'],
    'hand_dum': ['vel', 'f0', 'dur', 'seed'],
    'hand_tek': ['vel', 'dur', 'seed'],
    'riq': ['vel', 'dur', 'seed'],
    'shaker': ['vel', 'dur', 'decay', 'seed'],
    'woodblock': ['vel', 'f0', 'dur', 'seed'],
    'gong': ['vel', 'f0', 'dur', 'seed'],
    'cym_swell': ['vel', 'dur', 'seed'],
    'pulse_sub': ['vel', 'f0', 'dur', 'seed'],
}


class EventMix(object):
    def __init__(self, dur, loop=False, seed=1, ir='hall', wet=0.32, rms=-18.0):
        self.dur = float(dur); self.loop = loop; self.ir_kind = ir; self.wet = wet
        self.rms_target = 10.0 ** (rms / 20.0); self.rng = np.random.default_rng(seed)
        self.events = []; self.raws = []

    def add(self, t, monosig, gain=0.2, pan=0.0, wet=None, dt=0.0):
        if dt:
            t = t + float(dt)
        if monosig is None:
            return
        if isinstance(monosig, Ev):
            self.events.append(dict(t=float(t), fn=monosig.fn, pitch=monosig.pitch,
                                    dur=float(monosig.dur), vel=float(monosig.vel),
                                    kind=monosig.kind, kw=monosig.kw,
                                    gain=float(gain), pan=float(pan), wet=wet))
        elif isinstance(monosig, (list, tuple)):
            for x in monosig:
                self.add(t, x, gain, pan, wet)
        else:
            self.raws.append(dict(t=float(t), sig=np.asarray(monosig, dtype=np.float32),
                                   gain=float(gain), pan=float(pan), wet=wet))

    def finish(self, *a, **kw):
        return None


def patch_modules():
    stubs = {nm: pitch_stub(nm) for nm in PITCH_FNS}
    for nm, sig in DRUM_SIGS.items():
        stubs[nm] = _mk_drum(nm, sig)
    for nm, fn in stubs.items():
        setattr(engine, nm, fn)
    engine.Mix = EventMix

    def wrap_fx(fn):
        def fx(x, *a, **k):
            if isinstance(x, Ev):
                return x
            return fn(x, *a, **k)
        return fx
    for fx in ('lp', 'hp', 'bp', '_norm'):
        setattr(engine, fx, wrap_fx(getattr(engine, fx)))

    for m in list(sys.modules):
        if m in ('common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_a_plus', 'tracks_v3'):
            del sys.modules[m]
    mods = {}
    for mn in ['common', 'tracks_theme', 'tracks_intl', 'tracks_country', 'tracks_npc', 'tracks_a_plus', 'tracks_v3']:
        md = importlib.import_module(mn)
        for nm, fn in stubs.items():
            setattr(md, nm, fn)
        md.Mix = EventMix
        md.lp = engine.lp; md.hp = engine.hp; md.bp = engine.bp; md._norm = engine._norm
        mods[mn] = md
    return mods, stubs


def midi_of(freq, fallback=60):
    try:
        f = float(freq)
        if f <= 0:
            return fallback
        return int(round(69 + 12 * np.log2(f / 440.0)))
    except Exception:
        return fallback


# (is_drum, program) mapping. Drum channel uses key.
STR_PROG = {'violin': 48, 'viola': 48, 'cello': 42, None: 48}
BRASS_PROG = {'horn': 60, 'trumpet': 56, 'trombone': 57, 'tuba': 58, None: 60}
PLUCK_PROG = {'guzheng': 107, 'pipa': 106, 'yangqin': 15, 'guitar': 24, 'oud': 24,
              'pizz': 45, 'harp': 46, None: 107}


def map_event(e):
    """Return (is_drum, program, key, hold_dur, tail, let_ring)."""
    fn = e['fn']; kw = e['kw'] or {}
    dur = max(0.06, e['dur'])
    pitch = e['pitch']
    if fn == 'piano':
        return False, 0, pitch, dur, 1.2, False
    if fn == 'celesta':
        return False, 8, pitch, dur, 1.0, False
    if fn == 'bell':
        return False, 14, pitch, dur, 4.0, True
    if fn == 'marimba':
        return False, 12, pitch, dur, 0.7, False
    if fn == 'strings':
        return False, STR_PROG.get(e['kind'], 48), pitch, dur, 1.1, False
    if fn == 'pad_synth':
        return False, 89, pitch, dur, 2.0, False
    if fn == 'brass':
        return False, BRASS_PROG.get(e['kind'], 60), pitch, dur, 0.55, False
    if fn == 'clarinet':
        return False, 71, pitch, dur, 0.35, False
    if fn == 'dizi':
        prog = 75 if e['kind'] == 'xiao' else 73
        return False, prog, pitch, dur, 0.35, False
    if fn == 'accordion':
        return False, 21, pitch, dur, 0.35, False
    if fn == 'choir':
        prog = 53 if e['kind'] in ('oh', 'oo') else 52
        return False, prog, pitch, dur, 1.4, False
    if fn == 'pluck':
        return False, PLUCK_PROG.get(e['kind'], 107), pitch, dur, 0.8, False
    if fn == 'erhu':
        return False, 110, pitch, dur, 0.5, False
    if fn == 'bass':
        return False, 32, pitch, dur, 0.45, False

    # percussion
    if fn == 'drum_low':
        return True, 41, None, dur, 1.3, True
    if fn == 'taiko':
        return False, 116, midi_of(kw.get('f0', 58.0)), dur, 1.8, True
    if fn == 'kick_soft':
        return True, 36, None, dur, 0.55, True
    if fn == 'snare':
        return True, 38, None, dur, 0.75, True
    if fn == 'hand_dum':
        return True, 64, None, dur, 0.9, True
    if fn == 'hand_tek':
        return True, 62, None, dur, 0.45, True
    if fn == 'riq':
        return True, 54, None, dur, 0.55, True
    if fn == 'shaker':
        return True, 82, None, dur, 0.35, True
    if fn == 'woodblock':
        f0 = kw.get('f0', 780.0) or 780.0
        return True, (77 if f0 < 600 else 76), None, dur, 0.4, True
    if fn == 'gong':
        return False, 14, midi_of(kw.get('f0', 118.0)), max(dur, 4.5), 1.5, True
    if fn == 'cym_swell':
        return False, 119, 60, max(dur, 3.0), 0.8, True
    if fn == 'pulse_sub':
        return False, 39, midi_of(kw.get('f0', 46.0)), dur, 0.5, False
    return False, 0, int(pitch or 60), dur, 0.8, False


class SFRenderer(object):
    def __init__(self, sf2=SF2):
        self.synth = tinysoundfont.Synth(samplerate=SR)
        self.sfid = self.synth.sfload(sf2, gain=0.0, max_voices=256)
        self.cur_prog = None
        self.vel_tables = {}
        self._setup_channel(0)

    def _setup_channel(self, chan):
        s = self.synth
        s.control_change(chan, 7, 100)
        s.control_change(chan, 11, 127)
        s.control_change(chan, 10, 64)
        s.control_change(chan, 91, 0)
        s.control_change(chan, 93, 0)
        s.control_change(chan, 1, 0)

    def _select(self, is_drum, prog):
        key = (is_drum, prog)
        if self.cur_prog == key:
            return
        self.synth.sounds_off()
        if is_drum:
            self.synth.program_select(9, self.sfid, 128, 0, True)
        else:
            self.synth.program_select(0, self.sfid, 0, int(prog), False)
        self._setup_channel(9 if is_drum else 0)
        self.cur_prog = key

    def raw_note(self, is_drum, prog, key, vel, dur, tail, let_ring):
        """Render one note in isolation; returns stereo float32 (n,2)."""
        self._select(is_drum, prog)
        s = self.synth
        s.sounds_off()
        ch = 9 if is_drum else 0
        key = int(max(0, min(127, round(key))))
        vel = int(max(1, min(127, round(vel))))
        s.noteon(ch, key, vel)
        n_hold = int(max(1, round(dur * SR)))
        n_tail = int(max(1, round(tail * SR)))
        chunks = []
        chunks.append(np.frombuffer(s.generate(n_hold), dtype=np.float32).reshape(-1, 2).copy())
        if not let_ring:
            s.noteoff(ch, key)
        chunks.append(np.frombuffer(s.generate(n_tail), dtype=np.float32).reshape(-1, 2).copy())
        s.sounds_off()
        return chunks[0] if len(chunks) == 1 else np.concatenate(chunks, axis=0)

    def _calib_key(self, is_drum, prog, key):
        return (bool(is_drum), int(prog), int(key))

    def calib(self, is_drum, prog, key):
        ck = self._calib_key(is_drum, prog, key)
        if ck in self.vel_tables:
            return self.vel_tables[ck]
        ref_key = key
        if prog == 14:
            dur, tail, let_ring = 1.2, 3.0, True
        elif prog == 119:
            dur, tail, let_ring = 1.2, 2.0, True
        elif is_drum or prog in (116, 117):
            dur, tail, let_ring = 0.2, 1.0, True
        elif prog in (48, 42, 49, 40, 41, 89):
            dur, tail, let_ring = 1.0, 0.4, False
        else:
            dur, tail, let_ring = 0.8, 0.4, False
        vs = [24, 40, 56, 72, 88, 101, 114, 127]
        peaks = []
        for v in vs:
            a = self.raw_note(is_drum, prog, ref_key, v, dur, tail, let_ring)
            peaks.append(float(np.max(np.abs(a))) + 1e-9)
        mono = []
        for p in peaks:
            mono.append(max(p, mono[-1] if mono else 0.0))
        ref = float(np.interp(90.0, vs, mono))
        tab = dict(vs=vs, peaks=mono, ref=ref)
        self.vel_tables[ck] = tab
        return tab

    def choose_velocity(self, tab, target_ratio):
        vs = tab['vs']; peaks = tab['peaks']; ref = tab['ref']
        want = max(1e-4, target_ratio * ref)
        if want <= peaks[0]:
            return vs[0]
        if want >= peaks[-1]:
            return vs[-1]
        for i in range(len(vs) - 1):
            p0, p1 = peaks[i], peaks[i + 1]
            if p0 <= want <= p1:
                if p1 - p0 < 1e-9:
                    return vs[i]
                t = (want - p0) / (p1 - p0)
                return int(round(vs[i] + t * (vs[i + 1] - vs[i])))
        return 90

    def render_event(self, e):
        is_drum, prog, key, dur, tail, let_ring = map_event(e)
        if key is None:
            key = 60
        tab = self.calib(is_drum, prog, key)
        target_ratio = max(0.02, e['vel']) / 0.9
        v = self.choose_velocity(tab, target_ratio)
        audio = self.raw_note(is_drum, prog, key, v, dur, tail, let_ring)
        scale = 0.9 / max(tab['ref'], 1e-9)
        audio *= scale
        return audio


def add_stereo(mix, t, st, gain, pan, wet):
    if st is None or len(st) == 0:
        return
    N = mix.N
    i0 = int(round(t * SR))
    wpan = max(-1.0, min(1.0, pan))
    ang = (wpan + 1.0) * np.pi * 0.25
    gl = float(np.cos(ang) * gain)
    gr = float(np.sin(ang) * gain)
    w = mix.wet if wet is None else wet
    L = len(st)
    pos = 0
    while pos < L:
        if mix.loop:
            start = (i0 + pos) % N
            take = min(L - pos, N - start)
        else:
            start = i0 + pos
            if start < 0:
                cut = min(L - pos, -start)
                pos += cut
                continue
            if start >= N:
                break
            take = min(L - pos, N - start)
        seg = st[pos:pos + take]
        sl = seg[:, 0] * gl
        sr = seg[:, 1] * gr
        mix.dry[start:start + take, 0] += sl
        mix.dry[start:start + take, 1] += sr
        if w > 0:
            mix.send[start:start + take, 0] += sl * w
            mix.send[start:start + take, 1] += sr * w
        pos += take


def render_track(tid, rnd, log=print, out_dir=None, wav_dir=None):
    import render as R
    mods = rnd['mods']
    modname, fn_name, title, loop = R.REG[tid]
    t0 = time.time()
    em = getattr(mods[modname], fn_name)()
    dur = em.dur
    if not loop:
        dur = dur + 4.0
    real = REAL_MIX(dur=dur, loop=em.loop, seed=1, ir=em.ir_kind, wet=em.wet)
    real.rms_target = em.rms_target
    for rw in em.raws:
        real.add(rw['t'], rw['sig'], rw['gain'], rw['pan'], rw['wet'])
    sr = rnd['renderer']
    n_ev = 0
    for e in sorted(em.events, key=lambda x: x['t']):
        if e['t'] < -2.0:
            continue
        st = sr.render_event(e)
        add_stereo(real, e['t'], st, e['gain'], e['pan'], e['wet'])
        n_ev += 1
    if em.loop:
        audio = real.finish()
        audio = R.circular_crossfade(audio, k=2048)
    else:
        audio = real.finish(fade_out=2.0)
    peak = float(np.max(np.abs(audio))) if len(audio) else 0.0
    rms = float(np.sqrt(np.mean(audio.astype(np.float64) ** 2))) if len(audio) else 0.0
    seam = float(np.max(np.abs(audio[0] - audio[-1]))) if len(audio) else 0.0
    wd = wav_dir or WAV_DIR
    od = out_dir or OUT_DIR
    os.makedirs(wd, exist_ok=True); os.makedirs(od, exist_ok=True)
    pcm = (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16)
    wavp = os.path.join(wd, tid + '.wav')
    wavfile.write(wavp, SR, pcm)
    mp3p = os.path.join(od, tid + '.mp3')
    comment = ('%s | %s | %s | 时长 %.2fs | 原创谱面 QoderCN，采样音源 GeneralUser GS v1.47.1（S. Christian Collins，GeneralUser GS License v2.0），tinysoundfont 渲染'
               % (title, '循环（无缝，接回开头）' if loop else '单次', '128kbps CBR 44.1kHz 立体声', len(audio) / SR))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', wavp, '-codec:a', 'libmp3lame', '-b:a', '128k',
           '-ar', '44100', '-ac', '2', '-id3v2_version', '3',
           '-metadata', 'title=' + title, '-metadata', 'artist=' + AUTHOR,
           '-metadata', 'album=红线之上 原创配乐', '-metadata', 'date=2026',
           '-metadata', 'comment=' + comment, mp3p]
    subprocess.check_call(cmd)
    info = R.ffprobe(mp3p)
    ok = (info['ch'] == 2 and info['sr'] == 44100 and 128000 <= info['bitrate'] <= 192000
          and info['size'] <= 1500000 and 60.0 <= info['dur'] <= 150.0)
    log('[%s] %s %.2fs | mp3 %.2fs %dkbps %d bytes ch%d sr%d | peak %.2f rms %.3f seam %.4f | %d notes %.1fs %s'
        % (tid, 'LOOP' if loop else 'ONCE', len(audio) / SR, info['dur'], round(info['bitrate'] / 1000),
           info['size'], info['ch'], info['sr'], peak, rms, seam, n_ev, time.time() - t0, 'OK' if ok else 'CHECK'))
    return dict(id=tid, title=title, loop=loop, dur=info['dur'], size=info['size'],
                bitrate=info['bitrate'], ok=ok, peak=peak, rms=rms, seam=seam,
                notes=n_ev, render_s=round(time.time() - t0, 2))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--out', default=None)
    ap.add_argument('--wav', default=None)
    ap.add_argument('--sf2', default=SF2)
    args = ap.parse_args()
    import render as R
    mods, stubs = patch_modules()
    rnd = dict(mods=mods, stubs=stubs)
    rnd['renderer'] = SFRenderer(args.sf2)
    ids = args.ids or R.ORDER
    results = []
    for tid in ids:
        if tid not in R.REG:
            print('unknown', tid); continue
        try:
            results.append(render_track(tid, rnd, out_dir=args.out, wav_dir=args.wav))
        except Exception as e:
            import traceback; traceback.print_exc()
            print('[%s] ERROR %s: %s' % (tid, type(e).__name__, e))
    print('DONE', len(results), 'tracks; all ok =', all(r['ok'] for r in results))


if __name__ == '__main__':
    main()
