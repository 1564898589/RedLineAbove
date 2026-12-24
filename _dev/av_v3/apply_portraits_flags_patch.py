# -*- coding: utf-8 -*-
import re, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
p = 'index.html'
txt = open(p, encoding='utf-8', newline='').read()

def rep_once(s, old, new, label, crlf_in=True):
    n = s.count(old)
    if n != 1:
        raise RuntimeError('replace %s expected 1, got %d' % (label, n))
    return s.replace(old, new, 1)

def get_body(s, build):
    m = re.search(r'<script data-build="' + re.escape(build) + r'">(.*?)</script>', s, re.S)
    assert m, build
    return m.group(1)

def put_body(s, build, body_lf, sync_src=True):
    body_crlf = '\r\n' + body_lf.strip().replace('\r\n', '\n').replace('\n', '\r\n') + '\r\n'
    pat = re.compile(r'(<script data-build="' + re.escape(build) + r'">)(.*?)(</script>)', re.S)
    ms = list(pat.finditer(s))
    assert len(ms) == 1
    m = ms[0]
    out = s[:m.start()] + m.group(1) + body_crlf + m.group(3) + s[m.end():]
    sp = os.path.join('src', build)
    if sync_src and os.path.exists(sp):
        b_lf = body_lf.strip().replace('\r\n', '\n') + '\n'
        # 保留 src 原换行风格（既有 src 文件均为 LF）
        raw = open(sp, 'rb').read()
        if raw.count(b'\r\n') > raw.count(b'\n') // 2:
            b_out = b_lf.replace('\n', '\r\n').encode('utf-8')
        else:
            b_out = b_lf.encode('utf-8')
        open(sp, 'wb').write(b_out)
        print('synced src', build)
    return out

# ================= 1. ui/portraits.js =================
pb = get_body(txt, 'ui/portraits.js')
# block body read has CRLF; work in LF then write back via put_body
pb_lf = pb.replace('\r\n', '\n').strip('\n')

pb_lf = rep_once(pb_lf,
    '  function url(id) { return "portraits/" + id + ".jpg"; }',
    '''  /* k01–k08 与具名 m15–m22 共 48 张已重制为统一油画风肖像（原图保留在 portraits/ 根目录） */
  var OIL_RE = /^(k0[1-8]|m(1[5-9]|2[0-2]))(_2|_3)?$/;
  function url(id) { return (OIL_RE.test(String(id || "")) ? "portraits/oil/" : "portraits/") + id + ".jpg"; }''',
    'oil url')

old_pick = '''  /* 档内选图：只在年龄相符的那一档里选，绝不让青年落到中老年脸 */'''
# insert roleFit before pickFresh and update pickFresh signature & call in profileOfNpc
pb_lf = rep_once(pb_lf,
    '''  /* 优先用没被同档 NPC 占过的脸；池子用尽后按使用次数均摊，并保持确定性 */
  function pickFresh(gender, age, salt, used) {
    var pool = poolOf(gender, tierOf(age)), best = pool[0], bs = 1e9;
    for (var i = 0; i < pool.length; i++) {
      var e = pool[i], rid = e.root, u = used[rid] || 0;
      var score = u * 1000 + Math.abs(e.age - age) * 3 + (hstr(salt + "|" + rid) % 17);''',
    '''  /* 首次定脸时的职位/性格权重：只影响第一次分配，一旦写入缓存 root 终身锁死不换脸 */
  function roleFit(n, rid) {
    if (!n) return 0;
    var tier = String(n.tier || ""), title = String(n.title || ""), tr = String(n.trait || n.persona || "");
    var high = tier === "prov" || tier === "nation" || tier === "state" || (typeof n.rank === "number" && n.rank >= 6) ||
      /书记|市长|省长|部长|主席|主任|常委/.test(title);
    var fit = 0;
    if (high) {
      if (rid === "k06") fit -= 170;   /* k06 休闲皮夹克造型不派给厅局级以上领导 */
      if (/^(m04|m05|m13|m14|f05|f09|f13)$/.test(rid)) fit += 42;
    }
    if (/敢闯|锋芒|果断|雷厉/.test(tr) && /^(m02|m10|m11|k01|k07)$/.test(rid)) fit += 34;
    if (/谨小慎微|爱惜羽毛|稳健|稳重/.test(tr) && /^(m03|m12|m13|f04|f12)$/.test(rid)) fit += 34;
    return fit;
  }
  /* 优先用没被同档 NPC 占过的脸；池子用尽后按使用次数均摊，并保持确定性 */
  function pickFresh(gender, age, salt, used, npcObj) {
    var pool = poolOf(gender, tierOf(age)), best = pool[0], bs = 1e9;
    for (var i = 0; i < pool.length; i++) {
      var e = pool[i], rid = e.root, u = used[rid] || 0;
      var score = u * 1000 + Math.abs(e.age - age) * 3 + (hstr(salt + "|" + rid) % 17) - roleFit(npcObj, rid);''',
    'pickFresh weighted')

pb_lf = rep_once(pb_lf,
    'var chosen = pickFresh(gender, age, "npc:" + (n.id || n.name || "") + ":" + (n.title || "") + ":" + gender, used);',
    'var chosen = pickFresh(gender, age, "npc:" + (n.id || n.name || "") + ":" + (n.title || "") + ":" + gender, used, n);',
    'profileOfNpc pass n')

# stateOf + portraitHtml badge + npcFaceHtml badge
pb_lf = rep_once(pb_lf,
    '  function imgTag(id, cls, opt) {',
    '''  /* 人物命运状态叠加：直接由 n.status / n.alive 实时推导，状态恢复自动还原，不改底图 */
  function stateOf(n) {
    if (!n) return null;
    var st = String(n.status || "");
    if (n.alive === false || st === "dead") return { k: "dead", label: "故", cls: "st-dead" };
    if (/jailed|convicted|prison|arrest/.test(st)) return { k: "jailed", label: "在押", cls: "st-jail" };
    if (/investig|suspended/.test(st)) return { k: "investigate", label: "停职审查", cls: "st-inv" };
    if (/retire/.test(st)) return { k: "retire", label: "退休", cls: "st-ret" };
    if (/removed|demot/.test(st)) return { k: "removed", label: "免职", cls: "st-inv" };
    return null;
  }
  function imgTag(id, cls, opt) {''',
    'stateOf fn')

pb_lf = rep_once(pb_lf,
    '''    var pw = opt.w ? ' style="--pw:' + opt.w + 'px"' : "";
    var ph = '<span class="por-ph">' + imgTag(id, "por-img", { alt: grade + "肖像" }) + '</span>';''',
    '''    var pw = opt.w ? ' style="--pw:' + opt.w + 'px"' : "";
    var stObj = opt.npc ? stateOf(opt.npc) : null;
    var ph = '<span class="por-ph' + (stObj ? " " + stObj.cls : "") + '">' + imgTag(id, "por-img", { alt: grade + "肖像" })
      + (stObj && stObj.k === "dead" ? '<i class="por-ribbon"></i>' : "")
      + (stObj ? '<em class="por-badge">' + E(stObj.label) + '</em>' : "") + '</span>';''',
    'portraitHtml badge')

pb_lf = rep_once(pb_lf,
    '''  function npcFaceHtml(n) {
    var id = profileOfNpc(n);
    return '<div class="net-face">' + imgTag(id, "net-face-img", { top: true, alt: (n && n.name) || "人物" }) + '</div>';
  }''',
    '''  function npcFaceHtml(n) {
    var id = profileOfNpc(n), stObj = stateOf(n);
    return '<div class="net-face' + (stObj ? " " + stObj.cls : "") + '" style="position:relative">'
      + imgTag(id, "net-face-img", { top: true, alt: (n && n.name) || "人物" })
      + (stObj ? '<em class="por-badge">' + E(stObj.label) + '</em>' : "") + '</div>';
  }''',
    'npcFaceHtml badge')

pb_lf = rep_once(pb_lf,
    '    portraitHtml: portraitHtml, officialPortraitHtml: officialPortraitHtml,\n    npcPortraitHtml: npcPortraitHtml, npcFaceHtml: npcFaceHtml',
    '    portraitHtml: portraitHtml, officialPortraitHtml: officialPortraitHtml,\n    npcPortraitHtml: npcPortraitHtml, npcFaceHtml: npcFaceHtml, stateOf: stateOf, OIL_RE: OIL_RE',
    'API stateOf')

pb_lf = rep_once(pb_lf,
    '      ".por .por-ph{display:block;width:var(--pw,132px);aspect-ratio:3/4;border-radius:10px;overflow:hidden;background:#E4E8ED;border:1px solid #D9E0E8;box-shadow:0 1px 0 rgba(23,34,48,.04)}",',
    '''      ".por .por-ph{position:relative;display:block;width:var(--pw,132px);aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:#E4E8ED;border:1px solid #D5CBB8;box-shadow:0 1px 0 rgba(23,34,48,.04)}",
      ".st-dead img{filter:grayscale(1) brightness(.88) contrast(1.06)}",
      ".st-inv img{filter:grayscale(.5) brightness(.96)}",
      ".st-jail img{filter:grayscale(.85) brightness(.88)}",
      ".por-ribbon{position:absolute;left:0;top:0;width:0;height:0;border-style:solid;border-width:30px 30px 0 0;border-color:#1D2127 transparent transparent transparent;opacity:.88;pointer-events:none}",
      ".por-badge{position:absolute;left:50%;bottom:5px;transform:translateX(-50%);font-style:normal;font-size:10px;line-height:1.35;padding:1px 6px;border-radius:4px;white-space:nowrap;background:rgba(92,82,62,.88);color:#F7F1E3;letter-spacing:.04em;pointer-events:none}",
      ".st-inv .por-badge{background:rgba(43,76,126,.92)}.st-jail .por-badge{background:rgba(42,45,52,.92)}.st-dead .por-badge{background:rgba(28,30,34,.92)}",''',
    'portrait CSS badges')

txt = put_body(txt, 'ui/portraits.js', pb_lf, sync_src=True)

# ================= 2. world/romance.js（纯内联） =================
rb = get_body(txt, 'world/romance.js').replace('\r\n', '\n').strip('\n')
rb = rep_once(rb,
    '''  function fitTxt(str, maxPx, fs) {''',
    '''  function kinPortUrl(name, age, gender, salt) {
    try { return HX.portraits ? HX.portraits.url(HX.portraits.pickId(gender || "男", age || 60, salt || ("kin:" + name))) : ""; } catch (e) { return ""; }
  }
  function fitTxt(str, maxPx, fs) {''',
    'kinPortUrl helper')

rb = rep_once(rb,
    '''        + '<image href="' + esc(face) + '" x="' + (x0 + 8) + '" y="' + (y + h / 2 - 16) + '" width="32" height="32" clip-path="url(#' + cid + ')" preserveAspectRatio="xMidYMid slice"/>';''',
    '''        + '<image href="' + esc(face) + '" x="' + (x0 + 8) + '" y="' + (y + h / 2 - 16) + '" width="32" height="32" clip-path="url(#' + cid + ')" preserveAspectRatio="xMidYMid slice"' + (opt.dead ? ' filter="url(#ftDeadG)"' : "") + '/>'
        + (opt.dead ? '<path d="M' + (x0 + 6) + ',' + (y + h / 2 - 10) + ' L' + (x0 + 20) + ',' + (y + h / 2 - 24) + '" stroke="#22262C" stroke-width="5" opacity=".85"/>' : '');''',
    'treeNode dead veil')

rb = rep_once(rb,
    '''    var s = '<svg class="ftree" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="家族族谱">'
      + '<g transform="translate(' + cx + ',' + cy + ') scale(' + z + ') translate(' + (-cx) + ',' + (-cy) + ')">';''',
    '''    var s = '<svg class="ftree" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="家族族谱">'
      + '<defs><filter id="ftDeadG"><feColorMatrix type="saturate" values="0"/></filter></defs>'
      + '<g transform="translate(' + cx + ',' + cy + ') scale(' + z + ') translate(' + (-cx) + ',' + (-cy) + ')">';''',
    'ftree defs')

rb = rep_once(rb,
    's += treeNode("father", dad.name, dsub, P - PD, 16, 156, "", { cls: dad.alive === false ? "gone" : "" });',
    's += treeNode("father", dad.name, dsub, P - PD, 16, 156, kinPortUrl(dad.name, +dad.age || 62, "男", "dad:" + dad.name), { cls: dad.alive === false ? "gone" : "", dead: dad.alive === false });',
    'dad face')
rb = rep_once(rb,
    's += treeNode("mother", mom.name, msub, P + PD, 16, 156, "", { cls: mom.alive === false ? "gone" : "" });',
    's += treeNode("mother", mom.name, msub, P + PD, 16, 156, kinPortUrl(mom.name, +mom.age || 60, "女", "mom:" + mom.name), { cls: mom.alive === false ? "gone" : "", dead: mom.alive === false });',
    'mom face')
rb = rep_once(rb,
    'treeNode("kid" + ix, k.name, kidAgeOf(k) + "岁 · " + (k.gender === "女" ? "女儿" : "儿子"), kx, 232, 150, "", {});',
    'treeNode("kid" + ix, k.name, kidAgeOf(k) + "岁 · " + (k.gender === "女" ? "女儿" : "儿子"), kx, 232, 150, kinPortUrl(k.name, kidAgeOf(k), k.gender === "女" ? "女" : "男", "kid:" + k.name + ":" + (k.birth || ix)), {});',
    'kid face')
txt = put_body(txt, 'world/romance.js', rb, sync_src=False)

# ================= 3. 国旗统一（33 国纯 SVG 矢量、修云台/白鲸对比、消灭 23 个 PNG 404） =================
idb = get_body(txt, 'world/intl_data.js').replace('\r\n', '\n').strip('\n')
idb = rep_once(idb, 'fl: { l: "pale", e: "ring", c: "#C9A227" }', 'fl: { l: "pale", e: "ring", c: "#4B3168" }', 'yuntai emblem contrast')
txt = put_body(txt, 'world/intl_data.js', idb, sync_src=True)

iab = get_body(txt, 'world/intl_art.js').replace('\r\n', '\n').strip('\n')
iab = rep_once(iab,
    "    var s = '<svg class=\"itl-fsvg\" viewBox=\"0 0 320 200\" preserveAspectRatio=\"xMidYMid slice\" aria-hidden=\"true\" focusable=\"false\">' + flagBg(fl.l, co.flag) + em + '</svg>';",
    "    var s = '<svg class=\"itl-fsvg\" viewBox=\"0 0 320 200\" preserveAspectRatio=\"xMidYMid slice\" aria-hidden=\"true\" focusable=\"false\">' + flagBg(fl.l, co.flag) + em + '<rect x=\"0\" y=\"0\" width=\"320\" height=\"64\" fill=\"#FFFFFF\" opacity=\"0.05\" pointer-events=\"none\"/><rect x=\"0\" y=\"136\" width=\"320\" height=\"64\" fill=\"#0B1622\" opacity=\"0.06\" pointer-events=\"none\"/><rect x=\"1.5\" y=\"1.5\" width=\"317\" height=\"197\" fill=\"none\" stroke=\"#14202E\" stroke-opacity=\"0.2\" stroke-width=\"3\" pointer-events=\"none\"/></svg>';",
    'flagSvg sheen border')
txt = put_body(txt, 'world/intl_art.js', iab, sync_src=True)

inb = get_body(txt, 'world/intl.js').replace('\r\n', '\n').strip('\n')
inb = rep_once(inb,
    '''  /* 国旗：矢量旗面常驻（零请求）；既有人工交付的国旗位图加载成功后覆盖其上 */
  function flagHtml(co, lg, sm) {
    var A = root.HX && HX.assets, art = root.HX && HX.intlArt;
    var svg = (art && co && BY[co.id]) ? art.flagSvg(co.id) : "";
    return '<span class="itl-flag' + (lg ? " lg" : (sm ? " sm" : "")) + '">' + svg
      + ((A && A.flagUrl) ? '<img src="' + A.flagUrl(co.id) + '" alt="' + (co.short || co.name) + '国旗" loading="lazy" decoding="async" onerror="this.remove()">' : "")
      + '</span>';
  }''',
    '''  /* 国旗：33 国统一使用矢量旗面（零网络请求，杜绝无 PNG 的 23 国 404 与两套画风叠加） */
  function flagHtml(co, lg, sm) {
    var art = root.HX && HX.intlArt;
    var svg = (art && co && BY[co.id]) ? art.flagSvg(co.id) : "";
    return '<span class="itl-flag' + (lg ? " lg" : (sm ? " sm" : "")) + '" title="' + esc(co && (co.name || co.short) || "") + '">' + svg + '</span>';
  }''',
    'flagHtml unified svg')
txt = put_body(txt, 'world/intl.js', inb, sync_src=True)

# ================= 4. 版本与更新公告 =================
txt = rep_once(txt, 'var GAME_VERSION="0.93.40";', 'var GAME_VERSION="0.93.41";', 'version 0.93.41')
pn = (
    'var PATCHNOTES=[\r\n'
    '  {v:"0.93.41",name:"仪容",date:"2026-12-24",\r\n'
    '   lead:"人物肖像、族谱头像与列国国旗做了一次仪容统一：48 张肖像换成同体系油画笔触，人物第一次定脸时看职位与性格但定后不換脸，落马、审查、病故、退休都有明确角标；族谱补齐了父母与子女的真实头像。",\r\n'
    '   groups:[\r\n'
    '     {kind:"new",items:[\r\n'
    '       "48 张油画风肖像接入游戏：k01–k08 与八位固定具名人物的三档年龄像全部换为统一冷灰背景、柔光笔触的油画版（原图保留），眉眼与眼镜保留清晰度，人物升龄仍沿同一条链换年龄档。",\r\n'
    '       "职位与性格参与首次选脸：新登场人物首次分配肖像时，厅局级以上岗位优先成熟稳重的面孔并避开休闲皮夹克造型，性格也会影响候选权重；已分配过的人物沿用原 root，绝不中途换脸。",\r\n'
    '       "命运状态可视化角标：人物已故显示黑白照、左上黑纱与「故」标；在押、立案审查、退休、免职分别带对应灰度与标签，状态恢复后角标自动消失，头像框圆角统一为 8px。",\r\n'
    '       "族谱头像补全：父母与子女节点不再只显示姓氏文字或空白圆，改按性别年龄取稳定肖像；已故父母头像自动转黑白并加黑纱标记。",\r\n'
    '       "33 国国旗统一矢量绘制：去掉 10 张扁平 PNG 覆盖层与 23 个不存在的 PNG 请求（每次国际屏少 23 个 404），云台城邦金环改为深紫高对比色环，白鲸徽记保持白鲸蓝底高辨识度，所有旗面加细腻布面高光与细边。"\r\n'
    '     ]}\r\n'
    '   ]},\r\n'
)
txt = rep_once(txt, 'var PATCHNOTES=[\r\n', pn, 'PATCHNOTES 0.93.41')

open(p, 'wb').write(txt.encode('utf-8'))
print('PATCHED portraits + flags batch ok')
