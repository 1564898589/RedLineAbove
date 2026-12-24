# -*- coding: utf-8 -*-
# 一次性补丁（已执行勿重跑）：修复 musicdyn want() 高优先事件分支漏 file 导致 frame() 静默不切歌
import io, sys

REPS = [
    ('return { id: intlPick(s), chain: ["shidai"], reason: "国际事件" };',
     'return Object.assign(trackOf(intlPick(s)), { chain: ["shidai"], reason: "国际事件" });'),
    ('if (ev.crisis) return { id: "anliu", reason: "危机事件" };',
     'if (ev.crisis) return Object.assign(trackOf("anliu"), { reason: "危机事件" });'),
    ('if (ev.cat === "livelihood" || ev.cat === "folk" || ev.cat === "grass") return { id: "renjian", reason: "民生事件" };',
     'if (ev.cat === "livelihood" || ev.cat === "folk" || ev.cat === "grass") return Object.assign(trackOf("renjian"), { reason: "民生事件" });'),
    ('return { id: "hist-moment", reason: "重大历史节点（单次）" };',
     'return Object.assign(trackOf("hist-moment"), { kind: "once", reason: "重大历史节点（单次）" });'),
    ('return { id: "hist-moment", reason: "五年规划历史节点" };',
     'return Object.assign(trackOf("hist-moment"), { kind: "once", reason: "五年规划历史节点" });'),
    ('return { id: "shidai", reason: "年度述职" };',
     'return Object.assign(trackOf("shidai"), { reason: "年度述职" });'),
    ('var chain = w.chain || [], chosen = w;',
     'var chain = w.chain || [], chosen = w.file ? w : Object.assign(trackOf(w.id) || {}, w);'),
]

def patch_music_text(txt):
    for a, b in REPS:
        n = txt.count(a)
        if n != 1:
            raise RuntimeError("anchor count %d for: %s" % (n, a[:50]))
        txt = txt.replace(a, b)
    return txt

# 1) _dev/av_v3/musicdyn.js
mp = "_dev/av_v3/musicdyn.js"
with io.open(mp, "r", encoding="utf-8", newline="") as f:
    mraw = f.read()
m_crlf = "\r\n" in mraw
mt = mraw.replace("\r\n", "\n")
mt2 = patch_music_text(mt)
if m_crlf:
    mt2 = mt2.replace("\n", "\r\n")
with io.open(mp, "w", encoding="utf-8", newline="") as f:
    f.write(mt2)

# 2) index.html（纯 CRLF，只改 data-build="world/musicdyn.js" 块 + 版本与 PATCHNOTES）
hp = "index.html"
with io.open(hp, "r", encoding="utf-8", newline="") as f:
    hraw = f.read()
assert hraw.count("\r\n") > 140000 and hraw.replace("\r\n", "").count("\n") == 0
ht = hraw.replace("\r\n", "\n")

start_tag = '<script data-build="world/musicdyn.js">'
si = ht.index(start_tag)
ei = ht.index("</script>", si)
blk = ht[si:ei]
blk2 = patch_music_text(blk)
ht = ht[:si] + blk2 + ht[ei:]

assert 'GAME_VERSION="0.93.43";' in ht
ht = ht.replace('GAME_VERSION="0.93.43";', 'GAME_VERSION="0.93.44";', 1)
assert 'GAME_BUILD="2026-12-24.85";' in ht
ht = ht.replace('GAME_BUILD="2026-12-24.85";', 'GAME_BUILD="2026-12-24.86";', 1)

pn_anchor = 'var PATCHNOTES=[\n  {v:"0.93.43",name:"经纬"'
assert pn_anchor in ht
new_pn = (
    'var PATCHNOTES=[\n'
    '  {v:"0.93.44",name:"正音",date:"2026-12-24",\n'
    '   lead:"实机端到端验收揪出一个隐蔽的配乐静默缺陷：若干高优先级事件虽然算对了曲目编号，却没带上音频文件路径，播放引擎因此悄悄留在原曲。本版把这一整条链路彻底接通，并补齐闭环验证。",\n'
    '   groups:[\n'
    '     {kind:"fix",items:[\n'
    '       "修复国际事件（谈判/危机/战事/停火/合作/会议）、突发事件危机曲、民生事件、重大历史仪式单次曲《大潮》、五年规划节点与年度述职共 6 类配乐分支缺失音频文件字段的问题——此前这些场景实际并未切入目标配乐。",\n'
    '       "播放层新增曲目文件兜底解析：即使未来新增分支只写了曲目编号，引擎也会自动补齐文件与循环属性，杜绝同类静默失灵复发。"\n'
    '     ]}\n'
    '   ]},\n'
    '  {v:"0.93.43",name:"经纬"'
)
ht = ht.replace(pn_anchor, new_pn, 1)

with io.open(hp, "w", encoding="utf-8", newline="") as f:
    f.write(ht.replace("\n", "\r\n"))
print("OK musicdyn want() branches fixed and index.html bumped to 0.93.44")
