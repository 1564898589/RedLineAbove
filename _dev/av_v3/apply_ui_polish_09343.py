# -*- coding: utf-8 -*-
"""0.93.43「经纬」：权威 UI token 层、派系五色统一与徽记+领袖头像、会议参会人头像立场环、地图吸底工具条。
内联为真源修改；world/factions.js 整段同步回 src（LF）；主内联脚本与权威样式只改 index.html（纯 CRLF）。"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IDX = os.path.join(ROOT, 'index.html')
raw = open(IDX, 'r', encoding='utf-8', newline='').read()
assert '\n' not in raw.replace('\r\n', ''), 'must be pure CRLF before patch'
lf = raw.replace('\r\n', '\n')

def rep_once(text, old, new, label):
    c = text.count(old)
    assert c == 1, '%s expected 1 match, got %d' % (label, c)
    return text.replace(old, new, 1)

# ---------- 1) 内联 world/factions.js ----------
m = re.search(r'<script data-build="world/factions\.js">([\s\S]*?)</script>', lf)
assert m
f_inl = m.group(1)

p0 = f_inl.index('  var PLATFORM = {')
p1 = f_inl.index('  /* 两两底分（对称）')
plat = f_inl[p0:p1]
for old_c, new_c in [('"#8C3A2B"', '"#A63228"'), ('"#27384B"', '"#2B4C7E"'), ('"#2F6B4F"', '"#4A6B3A"'),
                     ('"#3E6E8E"', '"#276B73"'), ('"#8A6A2F"', '"#8C6423"')]:
    assert plat.count(old_c) == 1, 'platform color missing ' + old_c
    plat = plat.replace(old_c, new_c, 1)
f_inl = f_inl[:p0] + plat + f_inl[p1:]

emblem_js = '''  /* 五派矢量徽记与软底色（锋芒 / 方印盾 / 禾穗 / 青叶 / 天平）：颜色 + 图形 + 简称三编码 */
  var EMB_SOFT = { dev: "#F9ECEA", stab: "#EBF0F8", live: "#EEF4EA", eco: "#E8F3F4", prag: "#F8F1E4" };
  function emblemSvg(hk) {
    var col = (PLATFORM[hk] || PLATFORM.prag).color;
    var inner = "";
    if (hk === "dev") {
      inner = '<path d="M5 17L11 11l3.5 3.5L19 10" fill="none" stroke="' + col + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M14.5 9.5H19.5V14.5" fill="none" stroke="' + col + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M4 20.5h16" stroke="' + col + '" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>';
    } else if (hk === "stab") {
      inner = '<path d="M12 3.2L19.5 6v5.4c0 4.6-3 7.7-7.5 9.4C7.5 19.1 4.5 16 4.5 11.4V6L12 3.2z" fill="none" stroke="' + col + '" stroke-width="1.9" stroke-linejoin="round"/>'
        + '<rect x="9" y="9.5" width="6" height="6" rx="1" fill="' + col + '" opacity=".85"/>';
    } else if (hk === "live") {
      inner = '<path d="M12 20V5" stroke="' + col + '" stroke-width="1.9" stroke-linecap="round"/>'
        + '<path d="M12 14c-3.5 0-5.5-2-5.5-5 3.5 0 5.5 2 5.5 5zm0 0c3.5 0 5.5-2 5.5-5-3.5 0-5.5 2-5.5 5z" fill="' + col + '" opacity=".88"/>'
        + '<path d="M12 9.5c-2.5-.3-3.8-1.8-3.8-4.2 2.5.3 3.8 1.8 3.8 4.2zm0 0c2.5-.3 3.8-1.8 3.8-4.2-2.5.3-3.8 1.8-3.8 4.2z" fill="' + col + '" opacity=".65"/>';
    } else if (hk === "eco") {
      inner = '<path d="M19.5 4.5c-8.5-.5-14.5 3-14.5 9.5 0 2.5 1.5 4.5 4.5 4.5 6.5 0 10-5.5 10-14z" fill="' + col + '" fill-opacity=".14" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round"/>'
        + '<path d="M5.5 18.5L16 8" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>';
    } else {
      inner = '<path d="M12 4v15.5M6.5 19.5h11M4.5 7.5h15" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>'
        + '<path d="M4.5 7.5L2.5 13h4L4.5 7.5zM19.5 7.5l-2 5.5h4l-2-5.5z" fill="' + col + '" opacity=".85"/>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
  }
  function canAct(n) {'''
f_inl = rep_once(f_inl, '  function canAct(n) {', emblem_js, 'insert emblemSvg')

leader_stat = '''    /* 派系领袖与首席代表：优先读真实 G.factions[k].leaderId/leader，缺失时取该派在任最高职务者 */
    var facState = (G && G.factions) || {};
    var byIdNpc = {};
    npcs.forEach(function (n) { if (n && n.id) byIdNpc[n.id] = n; });
    keys.forEach(function (k) {
      var row = res.byKey[k];
      var fs = facState[k] || {};
      var lid = fs.leaderId || (typeof fs.leader === "string" ? fs.leader : null);
      var lnpc = (lid && byIdNpc[lid] && canAct(byIdNpc[lid])) ? byIdNpc[lid] : null;
      row.leaderRole = lnpc ? "派系领袖" : "首席代表";
      if (!lnpc) {
        npcs.forEach(function (n) {
          if (!canAct(n) || n.faction !== k) return;
          if (!lnpc || fin(n.rank, 0) > fin(lnpc.rank, 0) ||
              (fin(n.rank, 0) === fin(lnpc.rank, 0) && fin(n.age, 0) > fin(lnpc.age, 0))) lnpc = n;
        });
      }
      row.leaderId = lnpc ? lnpc.id : null;
      row.leaderName = lnpc ? lnpc.name : "";
      row.leaderTitle = lnpc ? (lnpc.title || "") : "";
    });
    res.list = keys.map(function (k) {'''
f_inl = rep_once(f_inl, '    res.list = keys.map(function (k) {', leader_stat, 'insert leader stats')

c_start = f_inl.index("      return '<div class=\"fac-card\" style=\"--fc:' + pf.color + '\">'")
c_end = f_inl.index('        + \'<div class="fac-meta facx-meta">', c_start)
new_card = '''      var hk = homeOf(r.k);
      var softBg = EMB_SOFT[hk] || EMB_SOFT.prag;
      var lface = "";
      if (r.leaderId) {
        var lnpc = (typeof root.findNpc === "function" && root.findNpc(r.leaderId)) || null;
        if (!lnpc) lnpc = ((root.G && root.G.world && root.G.world.npcs) || []).filter(function (x) { return x.id === r.leaderId; })[0];
        if (lnpc && typeof root.npcPortraitHtml === "function") {
          try { lface = root.npcPortraitHtml(lnpc, { raw: true, w: 34 }) || ""; } catch (eLp) { lface = ""; }
        }
      }
      var leaderHtml = r.leaderId ? '<div class="facx-leader" title="' + esc(r.leaderName + (r.leaderTitle ? " · " + r.leaderTitle : "")) + '">'
        + '<div class="facx-leader-face">' + lface + '</div>'
        + '<div class="facx-leader-meta"><b>' + esc(r.leaderName) + '</b><span>' + esc(r.leaderTitle || "在任干部") + '</span></div>'
        + '<span class="facx-leader-role">' + esc(r.leaderRole || "首席代表") + '</span></div>' : "";
      return '<div class="fac-card" style="--fc:' + pf.color + '">'
        + '<div class="facx-card-top"><div class="facx-h-title"><div class="facx-emblem" style="border-color:' + pf.color + ';background:' + softBg + '">' + emblemSvg(hk) + '</div><div>'
        + '<h3>' + esc(r.n) + (r.dyn ? '<span class="fac-tag">分裂翼</span>' : "") + '</h3>'
        + '<div class="fac-motto">「' + esc(pf.motto) + '」</div>'
        + '</div></div><div class="facx-share"><b>' + pct(r.share) + '</b><span>在册 ' + r.members + ' 人</span></div></div>'
        + leaderHtml
        + '<div class="fac-bar"><i style="width:' + Math.round(r.share * 100) + '%;background:' + pf.color + '"></i></div>'
'''
f_inl = f_inl[:c_start] + new_card + f_inl[c_end:]

lf = lf[:m.start(1)] + f_inl + lf[m.end(1):]
with open(os.path.join(ROOT, 'src', 'world', 'factions.js'), 'w', encoding='utf-8', newline='\n') as sf:
    sf.write(f_inl.lstrip('\n'))
print('factions inline & src synced, len=', len(f_inl))

# ---------- 2) 主内联 meetingHtml 三处头像接入 ----------
old_missing = (
    '      var n=findNpc(id);if(!n)return "";\n'
    '      if(!here[id]){var _ah=\'<div class="att gone"><div class="att-name">\'+esc(n.name)+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n.title)+\'</div>\'\n'
    '        +\'<div class="att-st"><span class="dot2" style="background:#CFC5AC"></span>\''
)
new_missing = (
    '      var n=findNpc(id);if(!n)return "";\n'
    '      ensureMeetProfile(n);\n'
    '      if(!here[id]){var _ah=\'<div class="att gone"><div class="att-top"><div class="att-por" style="--sc:#B4AC9B">\'+(typeof npcPortraitHtml==="function"?npcPortraitHtml(n,{raw:true,w:42}):"")+\'</div><div class="att-top-txt"><div class="att-name">\'+esc(n.name)+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n.title)+\'</div><span class="att-stance-mini">未到会</span></div></div>\'\n'
    '        +\'<div class="att-st"><span class="dot2" style="background:#CFC5AC"></span>\''
)
lf = rep_once(lf, old_missing, new_missing, 'missing attendee card')

old_att = (
    '      var _ch=\'<div class="att\'+(n.follow?" lobbied":"")+(untouch?" locked":"")+\'" title="理由：\'+esc(_rsn)+\'">\'\n'
    '        +\'<div class="att-name">\'+esc(n.name)+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n.title)+\'</div>\''
)
new_att = (
    '      var _scCol=(tagCls==="good"?"#4A6B3A":(tagCls==="bad"?"#A63228":"#8C6423"));\n'
    '      var _ch=\'<div class="att\'+(n.follow?" lobbied":"")+(untouch?" locked":"")+\'" style="--sc:\'+_scCol+\'" title="理由：\'+esc(_rsn)+\'">\'\n'
    '        +\'<div class="att-top"><div class="att-por" style="--sc:\'+_scCol+\'">\'+(typeof npcPortraitHtml==="function"?npcPortraitHtml(n,{raw:true,w:42}):"")+\'</div><div class="att-top-txt"><div class="att-name">\'+esc(n.name)+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n.title)+\'</div>\'\n'
    '        +\'<span class="att-stance-mini">\'+esc(tag)+\'</span></div></div>\''
)
lf = rep_once(lf, old_att, new_att, 'attendee card head')

old_self = (
    '    var selfRow=\'<div class="att"><div class="att-name">你</div>\'\n'
    '      +\'<div class="att-role">\'+esc(ROLES[G.rank].title)+\'</div>\'\n'
    '      +\'<div class="att-st"><span class="dot2" style="background:\'+stCol.support+\'"></span>\''
)
new_self = (
    '    var selfRow=\'<div class="att" style="--sc:var(--pine)"><div class="att-top"><div class="att-por" style="--sc:#4A6B3A">\'+(typeof officialPortraitHtml==="function"?officialPortraitHtml(G.rank,{age:G.age,raw:true,label:false,w:42}):"")+\'</div><div class="att-top-txt"><div class="att-name">你</div>\'\n'
    '      +\'<div class="att-role">\'+esc(ROLES[G.rank].title)+\'</div><span class="att-stance-mini">你的表态</span></div></div>\'\n'
    '      +\'<div class="att-st"><span class="dot2" style="background:\'+stCol.support+\'"></span>\''
)
lf = rep_once(lf, old_self, new_self, 'selfRow head')

old_det = (
    '      return \'<div class="att\'+(st==="recuse"?" rec":"")+\'"><div class="att-name">\'+esc(n?n.name:"未到")+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n?n.title:"通知发了，人没来")+\'</div>\''
)
new_det = (
    '      return \'<div class="att\'+(st==="recuse"?" rec":"")+\'" style="--sc:\'+c+\'"><div class="att-top">\'+(n?\'<div class="att-por" style="--sc:\'+c+\'">\'+(typeof npcPortraitHtml==="function"?npcPortraitHtml(n,{raw:true,w:42}):"")+\'</div>\':"")+\'<div class="att-top-txt"><div class="att-name">\'+esc(n?n.name:"未到")+\'</div>\'\n'
    '        +\'<div class="att-role">\'+esc(n?n.title:"通知发了，人没来")+\'</div></div></div>\''
)
lf = rep_once(lf, old_det, new_det, 'det card head')

# ---------- 3) 权威 UI 设计 token 与联动样式层（放在所有既有 style 之后） ----------
style_block = '''<style id="hx-art-direction-v2">
html:root{
  --paper:#F3EFE5;--paper-2:#FBF9F3;--paper-3:#EFE9DA;
  --ink:#1F2D3A;--ink-2:#47515C;--ink-3:#5D646C;
  --line:#D8D0BE;--line-2:#C4B9A2;
  --navy:#1F3A52;--seal:#A63228;--r:8px;
  --shadow-sm:0 1px 2px rgba(31,45,58,.06);
  --shadow:0 2px 12px -8px rgba(31,45,58,.20);
  --shadow-lg:0 10px 32px -16px rgba(31,45,58,.30);
}
.card,.fac-card,.fac-box,.ifac-card,.mp-bar,.pact,.att{border-radius:var(--r);}
.card{border-color:var(--line);}
/* 派系五色全局统一编码：朱砂发展 / 黛蓝稳定 / 暖绿民生 / 青碧环保 / 铜金务实 */
.fac-dev {background:#F9E8E5;color:#99291F;border-color:rgba(166,50,40,.28);}
.fac-stab{background:#E7EEF7;color:#244471;border-color:rgba(43,76,126,.28);}
.fac-live{background:#ECF2E6;color:#3E5A31;border-color:rgba(74,107,58,.28);}
.fac-eco {background:#E4F1F2;color:#1F5A61;border-color:rgba(39,107,115,.28);}
.fac-prag{background:#F7EFDF;color:#7A561B;border-color:rgba(140,100,35,.30);}
/* 派系徽记与领袖信息条 */
.facx-h-title{display:flex;align-items:flex-start;gap:10px;min-width:0;}
.facx-emblem{width:36px;height:36px;flex:none;border-radius:8px;border:1.5px solid;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 2px rgba(255,255,255,.7);}
.facx-emblem svg{width:23px;height:23px;display:block;}
.facx-leader{display:flex;align-items:center;gap:9px;margin:4px 0 8px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper-2);}
.facx-leader-face{width:36px;height:42px;flex:none;overflow:hidden;border-radius:6px;border:1px solid var(--line);background:var(--paper-3);}
.facx-leader-face img,.facx-leader-face svg{width:100%!important;height:100%!important;object-fit:cover;object-position:top center;display:block;}
.facx-leader-meta{min-width:0;flex:1;font-size:11.5px;color:var(--ink-2);line-height:1.4;}
.facx-leader-meta b{display:block;font-size:12.5px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.facx-leader-meta span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink-3);font-size:11px;}
.facx-leader-role{flex:none;font-size:10px;color:var(--fc,#8C6423);font-weight:600;}
/* 会议参会人头像与立场色环 */
.att-top{display:flex;align-items:center;gap:9px;margin-bottom:4px;}
.att-top-txt{min-width:0;flex:1;}
.att-por{width:44px;height:50px;flex:none;border-radius:9px;border:2px solid var(--sc,#8C6423);box-sizing:border-box;overflow:hidden;background:var(--paper-3);}
.att-por img,.att-por svg{width:100%!important;height:100%!important;object-fit:cover;object-position:top center;display:block;border-radius:6px;}
.att.gone .att-por{border-color:#B4AC9B;background:#F1EEE6;}
.att.gone .att-por img,.att.gone .att-por svg{filter:grayscale(.8);opacity:.82;}
.att-stance-mini{font-size:10.5px;font-weight:600;color:var(--sc,#7A6A44);margin-top:2px;display:block;line-height:1.35;}
.att .att-name{overflow-wrap:anywhere;line-height:1.35;}
.att{border-color:var(--line);background:var(--paper-2);}
.att.lobbied{border-color:rgba(74,107,58,.48);}
.att.locked{border-color:rgba(166,50,40,.36);}
/* 地图策略沙盘外框与手机端吸底工具栏 */
.map-wrap{border:1px solid var(--line-2);border-radius:10px;background:#EAE5D8;box-shadow:var(--shadow);}
.map-wrap>.map-svg{background:#DCE4E8;}
.mp-lays button.on{box-shadow:0 1px 3px rgba(31,58,82,.3);}
@media (max-width:760px){
  .map-wrap>.mp-bar{position:sticky;bottom:56px;z-index:25;background:rgba(251,249,243,.97);box-shadow:0 4px 18px rgba(31,45,58,.18);margin:6px 4px 0;}
  .mp-zooms button{height:34px;min-width:34px;font-size:13px;}
}
</style>
'''
assert lf.count('</body>') >= 1
idx_body = lf.rfind('</body>')
lf = lf[:idx_body] + style_block + lf[idx_body:]

# ---------- 4) 版本与 PATCHNOTES ----------
lf = rep_once(lf, 'var GAME_VERSION="0.93.42";', 'var GAME_VERSION="0.93.43";', 'version')
lf = rep_once(lf, 'var GAME_BUILD="2026-12-24.84";', 'var GAME_BUILD="2026-12-24.85";', 'build')
pn_anchor = 'var PATCHNOTES=[\n'
pn_new = pn_anchor + (
    '  {v:"0.93.43",name:"经纬",date:"2026-12-24",\n'
    '   lead:"界面色彩、派系辨识度与会议桌面做了一次统一：五派在全国任何页面都是同一套五色与徽记，派系卡亮出领袖或首席代表头像，与会人员带头像与立场色环，纸面墨色与圆角收拢统一。",\n'
    '   groups:[\n'
    '     {kind:"tune",items:[\n'
    '       "五派全局统一五色编码：发展派朱砂、稳定派黛蓝、民生派暖绿、环保派青碧、务实派铜金——派系芯片、实力条、徽记不再各自为政（原先发展派芯片竟是深蓝色、稳定派是金色）。",\n'
    '       "权威纸墨设计变量收拢：原先五处互相覆盖的纸色、墨色与 7px/13px 圆角统一为米宣底、墨色分级与 8px 圆角体系，次要文字对比度同步达标。"\n'
    '     ]},\n'
    '     {kind:"new",items:[\n'
    '       "派系卡配专属矢量徽记与领袖头像：发展锋芒、稳定方盾、民生禾穗、环保青叶、务实天平五枚徽记，优先显示真实派系领袖（无领袖数据时按职务显示首席代表）的头像、姓名与职务。",\n'
    '       "会议与会人员卡片接入真实头像与立场色环：会前阶段在会、未到会与沟通标签同卡呈现；表决结果页补主持人「你」与每位参会人的头像并按赞成/反对/弃权配色。",\n'
    '       "地图手机端工具栏吸底：竖屏看地图时图层切换与缩放复位按钮吸附在底部上方方便点按，地图外框统一沙盘纸面质感。"\n'
    '     ]}\n'
    '   ]},\n'
)
lf = rep_once(lf, pn_anchor, pn_new, 'PATCHNOTES[0]')

out_crlf = lf.replace('\n', '\r\n')
open(IDX, 'w', encoding='utf-8', newline='').write(out_crlf)
print('0.93.43 written OK')
