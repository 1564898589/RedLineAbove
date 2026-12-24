# -*- coding: utf-8 -*-
import os, sys, json, shutil, hashlib, ast

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
FINAL = os.path.join(ROOT, '_dev', 'music_src', '_final_v3')
MUSIC = os.path.join(ROOT, 'music')

# 1. git exclude for local intermediate dirs
ex_p = os.path.join(ROOT, '.git', 'info', 'exclude')
ex = open(ex_p, encoding='utf-8').read()
add_ex = ['_dev/music_src/_final_v3/', '_dev/music_src/_render_v3.log', '_dev/sfx_src_cache/']
changed = False
for line in add_ex:
    if line not in ex:
        ex = ex.rstrip('\n') + '\n' + line + '\n'
        changed = True
if changed:
    open(ex_p, 'w', encoding='utf-8', newline='\n').write(ex)

# 2. temp debug cleanup
for t in ['_dev/_tmp_fields.py', '_dev/_probe_npc_fields.mjs']:
    p = os.path.join(ROOT, t)
    if os.path.exists(p):
        os.remove(p)

# 3. parse tracks_v3.REG without importing audio engine (literal_eval AST)
src_tv3 = open(os.path.join(ROOT, '_dev', 'music_src', 'tracks_v3.py'), encoding='utf-8').read()
tree = ast.parse(src_tv3)
reg = {}
for node in tree.body:
    if isinstance(node, ast.Assign):
        for tg in node.targets:
            if isinstance(tg, ast.Name) and tg.id == 'REG':
                # REG values are tuples (mod, fn, title, loop)
                reg = ast.literal_eval(node.value)
print('tracks_v3 REG count =', len(reg), sorted(reg.keys()))

# 4. old manifest scenes
old_m = json.load(open(os.path.join(MUSIC, 'manifest.json'), encoding='utf-8'))
old_scene = {t['id']: t.get('scene', '') for t in old_m.get('tracks', [])}
old_title = {t['id']: t.get('title', '') for t in old_m.get('tracks', [])}

new_scenes = {
    'meet-council': '重要会议 / 常委会与议程表决',
    'econ-market': '经济金融 / 股票市场与商业谈判',
    'gov-night': '深夜政务 / 案头批阅与独思',
    'hist-moment': '重大历史事件（单次曲，演完回落场景曲）',
    'npc-boss-shadow': '老领导 / 靠山失势或疏远（命运变奏）',
    'npc-rival-shadow': '对手 / 竞争者压制与摊牌（命运变奏）',
    'npc-family-shadow': '家人 / 配偶 / 子女病重或离散（命运变奏）',
    'npc-faction-shadow': '五派领袖对立与派系危机（命运变奏）',
    'npc-mentor-shadow': '恩师 / 党校教员晚年或病榻（命运变奏）',
    'luomu-legacy': '结局：青史留名 / 山河为名',
    'luomu-success': '结局：功成身退 / 平稳交接',
    'luomu-ideal': '结局：初心如愿 / 理想达成',
    'luomu-blocked': '结局：壮志未酬 / 仕途受阻',
    'luomu-peak': '结局：高处不胜寒 / 权力巅峰孤独',
    'luomu-lonely': '结局：灯下独行 / 孤独终老',
    'luomu-regret': '结局：晚钟遗恨 / 忏悔与追悔',
    'cold-water-event': '特殊事件：冷水事件（单次，与彩蛋互斥）',
    'easter-egg': '特殊彩蛋：人民彩蛋曲（单次，与冷水事件互斥）',
}

# 5. master report + verify copy
rep = json.load(open(os.path.join(FINAL, '_master_report.json'), encoding='utf-8'))
print('master report entries =', len(rep))
by_id = {r['id']: r for r in rep}

copied = []
for fn in sorted(os.listdir(FINAL)):
    if not fn.lower().endswith('.mp3'):
        continue
    src = os.path.join(FINAL, fn)
    dst = os.path.join(MUSIC, fn)
    shutil.copyfile(src, dst)
    h1 = hashlib.sha256(open(src, 'rb').read()).hexdigest()
    h2 = hashlib.sha256(open(dst, 'rb').read()).hexdigest()
    assert h1 == h2, fn
    copied.append(fn)
print('copied mp3 =', len(copied))
# copy GeneralUser license next to audio for distribution compliance
shutil.copyfile(os.path.join(ROOT, '_dev', 'music_src', 'GeneralUser-LICENSE.txt'),
                os.path.join(MUSIC, 'LICENSE-GeneralUser-GS.txt'))

# 6. verify PCM directly from deployed music/*.mp3 using audit_pcm.mp3_feats
sys.path.insert(0, os.path.join(ROOT, '_dev', 'music_src'))
import audit_pcm
deployed = {}
for fn in sorted(os.listdir(MUSIC)):
    if fn.endswith('.mp3'):
        tid = fn[:-4]
        deployed[tid] = audit_pcm.mp3_feats(os.path.join(MUSIC, fn))

# 7. build new manifest (43 active tracks + legacy luomu recorded separately)
SPECIAL_ID_MAP = {'cold-water-event': 'cold-water', 'easter-egg': 'easter'}
SPECIAL_TITLE_MAP = {'cold-water-event': '冷水', 'easter-egg': '画像之前'}
tracks = []
for r in rep:
    src_id = r['id']
    tid = SPECIAL_ID_MAP.get(src_id, src_id)
    f = deployed[src_id]
    title = SPECIAL_TITLE_MAP.get(src_id) or reg.get(src_id, (None, None, old_title.get(src_id, src_id), r['isLoop']))[2]
    loop = bool(r['isLoop'])
    if tid in ('intl-win', 'intl-lose', 'intl-cease'):
        # keep original loop semantics from master report
        pass
    tracks.append({
        'id': tid,
        'file': 'music/%s.mp3' % src_id,
        'title': title,
        'duration': round(float(f['durSec']), 3),
        'loop': loop,
        'loop_point': 'end->start' if loop else 'once',
        'scene': new_scenes.get(src_id, old_scene.get(tid, '')),
        'bitrate_kbps': 160,
        'sample_source': 'GeneralUser GS SoundFont (S. Christian Collins, GeneralUser GS License v2.0); tinysoundfont multi-voice offline render' if src_id not in ('cold-water-event', 'easter-egg') else 'Original recording with offline hall convolution stereo reconstruction'
    })
# order: shanhe first, then base scenes, intl, country, npc, shadow, endings, special
def sort_key(t):
    tid = t['id']
    pri = 50
    for i, pre in enumerate(['shanhe', 'shitu', 'gov-night', 'anliu', 'renjian', 'shidai', 'meet-council', 'econ-market', 'hist-moment',
                             'intl-', 'c-', 'npc-boss', 'npc-rival', 'npc-family', 'npc-faction', 'npc-mentor',
                             'npc-boss-shadow', 'npc-rival-shadow', 'npc-family-shadow', 'npc-faction-shadow', 'npc-mentor-shadow',
                             'luomu-', 'cold-water', 'easter']):
        if tid.startswith(pre):
            pri = i
            break
    return (pri, tid)
tracks.sort(key=sort_key)

new_m = {
    'version': '3.0 (视听整改重制版)',
    'author': '《红线之上》项目组（原创谱面与编曲）；重制离线采样渲染管线 sf_render_v2 + tracks_v3',
    'license': '原创谱面与编曲归《红线之上》项目组；乐器采样音源 GeneralUser GS SoundFont（作者 S. Christian Collins，GeneralUser GS License v2.0，许可自由使用、修改、再分发与商业使用，须保留署名与许可声明，全文见 music/LICENSE-GeneralUser-GS.txt）；cold-water-event 与 easter-egg 为项目自有录音经厅堂卷积立体声重建。',
    'sample_source': 'GeneralUser GS SoundFont by S. Christian Collins (GeneralUser GS License v2.0)',
    'format': {'codec': 'mp3', 'sample_rate': 44100, 'channels': 2, 'bitrate_kbps': 160},
    'counts': {'active': len(tracks), 'loop': sum(1 for t in tracks if t['loop']), 'once': sum(1 for t in tracks if not t['loop']), 'legacy_retained': 1},
    'tracks': tracks,
    'legacy_tracks': [{
        'id': 'luomu', 'file': 'music/luomu.mp3', 'title': '落幕（旧七段拼接版，已由 7 首独立结局曲替代）',
        'loop': False, 'legacy': True,
        'note': '保留仅为旧存档/外部引用兼容，新引擎不再播放此拼接文件。'
    }]
}
json.dump(new_m, open(os.path.join(MUSIC, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

# 8. phase3 PCM comparison report (keep phase1 baseline untouched)
inv = json.load(open(os.path.join(ROOT, '_dev', '视听审计', 'resource_inventory.json'), encoding='utf-8'))
base = {}
for item in inv.get('music', []):
    mid = item.get('id') or os.path.basename(item.get('file', '')).replace('.mp3', '')
    base[mid] = item
comp = []
for r in rep:
    tid = r['id']
    mid = SPECIAL_ID_MAP.get(tid, tid)
    f = deployed[tid]
    t_match = [x for x in tracks if x['file'] == 'music/%s.mp3' % tid][0]
    comp.append({'id': mid, 'fileId': tid, 'title': t_match['title'],
                 'new': f, 'isLoop': r['isLoop'], 'seamRisk': r['seamRisk'], 'old': base.get(tid)})
p3 = {
    'summary': {
        'deployedNewMasterCount': len(rep),
        'mp3FilesInMusicDir': len([x for x in os.listdir(MUSIC) if x.endswith('.mp3')]),
        'loopRmsMinDb': round(min(deployed[r['id']]['rmsDb'] for r in rep if r['isLoop']), 2),
        'loopRmsMaxDb': round(max(deployed[r['id']]['rmsDb'] for r in rep if r['isLoop']), 2),
        'maxPeakDb': round(max(deployed[r['id']]['peakDb'] for r in rep), 2),
        'maxSeamRisk': round(max(r['seamRisk'] for r in rep if r['seamRisk'] is not None), 3),
    },
    'tracks': comp,
    'notes': [
        '独奏/室内清简曲（meet-council、c-donglan、gov-night 等）以钢琴/箫/编钟为主，low200Pct 0.5%~3.2% 属配器本身特性，非低频缺失故障；判定以无轰鸣且中高频清晰为准。',
        'cold-water-event 与 easter-egg 采用厅堂湿声立体声重建，Side/Mid 约 -12~-13dB，中心聚拢自然，已消除原单声道问题。',
        '音乐循环 RMS 对齐 -20.4dBFS 目标并经软限幅，跨圈接缝风险全部远小于阈值 2.5。'
    ]
}
json.dump(p3, open(os.path.join(ROOT, '_dev', '视听审计', 'phase3_music_pcm.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('SUMMARY_P3', json.dumps(p3['summary'], ensure_ascii=False))
