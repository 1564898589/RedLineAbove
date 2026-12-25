# -*- coding: utf-8 -*-
"""后台批量渲染 tracks_a_plus 的 37 段新谱面到无损 WAV（供二次母带合成）。"""
import os, sys, time, json
import multiprocessing as mp

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

OUT_RAW = os.path.join(HERE, '_a_plus_raw')
OUT_WAV = os.path.join(HERE, '_a_plus_wav')
os.makedirs(OUT_RAW, exist_ok=True)
os.makedirs(OUT_WAV, exist_ok=True)

_RR = None


def _init():
    global _RR
    import sf_render_v2 as v2
    _RR = v2.ContinuousVoiceRenderer()


def _one(tid):
    import sf_render_v2 as v2
    t0 = time.time()
    try:
        info = v2.render_track_v2(tid, out_id=tid, loop_override=True, out_dir=OUT_RAW, wav_dir=OUT_WAV,
                                  rms_db=-19.0, ls_db=-3.8, hs_db=2.2, renderer=_RR, log=lambda s: None)
        info['ok'] = True
        info['sec'] = round(time.time() - t0, 1)
        return info
    except Exception as ex:
        import traceback
        return dict(id=tid, ok=False, error=str(ex), trace=traceback.format_exc()[-900:])


if __name__ == '__main__':
    import tracks_a_plus
    ids = sorted(tracks_a_plus.REG_EXTRA.keys())
    logp = os.path.join(OUT_RAW, '_batch_a_plus.log')
    res = []
    ctx = mp.get_context('spawn')
    with ctx.Pool(processes=min(6, os.cpu_count() or 4), initializer=_init) as pool:
        for r in pool.imap_unordered(_one, ids):
            res.append(r)
            with open(logp, 'a', encoding='utf-8') as f:
                f.write(('%s ok=%s sec=%s dur=%s low=%s err=%s\n' % (
                    r.get('id'), r.get('ok'), r.get('sec'), r.get('dur'),
                    r.get('low200Pct'), r.get('error', ''))) + '\n')
            print('DONE %s ok=%s (%d/%d)' % (r.get('id'), r.get('ok'), len(res), len(ids)), flush=True)
    json.dump(res, open(os.path.join(OUT_RAW, '_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    bad = [r for r in res if not r.get('ok')]
    print('ALL DONE count=%d bad=%d' % (len(res), len(bad)), flush=True)
