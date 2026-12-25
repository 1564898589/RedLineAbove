import io

def patch_text(t, is_html):
    nl = '\r\n' if is_html else '\n'
    raw = t
    t = raw.replace('\r\n', '\n')

    # 1) fadeOutActive flag
    old_decl = '  var fadeTimer = null, fadeGen = 0;'
    new_decl = '  var fadeTimer = null, fadeGen = 0, fadeOutActive = false;'
    assert t.count(old_decl) == 1, 'decl'
    t = t.replace(old_decl, new_decl, 1)

    old_clear = '''  function clearFade() {
    fadeGen++;
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
  }'''
    new_clear = '''  function clearFade() {
    fadeGen++;
    fadeOutActive = false;
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
  }'''
    assert t.count(old_clear) == 1, 'clearFade'
    t = t.replace(old_clear, new_clear, 1)

    # 2) crossfadeTo zero-target pause slot itself
    old_zero = '''    if (target <= 0.0001) {
      slot.volume = 0;'''
    new_zero = '''    if (target <= 0.0001) {
      slot.volume = 0;
      try { slot.pause(); } catch (e) { }'''
    assert t.count(old_zero) == 1, 'zero branch'
    t = t.replace(old_zero, new_zero, 1)

    # 3) crossfadeOutOnly: all slots + non-restartable while running
    old_out = '''  function crossfadeOutOnly(ms, pauseAfter) {
    clearFade();
    var gen = fadeGen, s = activeEl();
    if (!s) return;
    var from = s.volume || 0, steps = Math.max(2, Math.round((ms || 500) / 50)), n = 0;
    fadeTimer = setInterval(function () {
      if (gen !== fadeGen) { clearInterval(fadeTimer); fadeTimer = null; return; }
      n++;
      var t = Math.min(1, n / steps);
      try { s.volume = Math.max(0, from * (1 - t)); } catch (e) { }
      if (n >= steps) {
        clearInterval(fadeTimer); fadeTimer = null;
        if (pauseAfter !== false) { try { s.pause(); } catch (e) { } }
        if (root.MUSIC && (!root.MUSIC.src || (cur && root.MUSIC.src === cur.file))) root.MUSIC.playing = false;
      }
    }, 50);
  }'''
    new_out = '''  function crossfadeOutOnly(ms, pauseAfter) {
    if (fadeTimer && fadeOutActive) return; /* 淡出进行中不重复重启，避免淡出被无限拉长 */
    clearFade();
    var gen = fadeGen, targets = [];
    for (var i = 0; i < slots.length; i++) if (slots[i] && !slots[i].paused) targets.push({ el: slots[i], v0: slots[i].volume || 0 });
    if (!targets.length) { if (root.MUSIC) root.MUSIC.playing = false; return; }
    var steps = Math.max(2, Math.round((ms || 500) / 50)), n = 0;
    fadeOutActive = true;
    var timer = setInterval(function () {
      if (gen !== fadeGen) { clearInterval(timer); if (fadeTimer === timer) { fadeTimer = null; fadeOutActive = false; } return; }
      n++;
      var t = Math.min(1, n / steps);
      for (var j = 0; j < targets.length; j++) { try { targets[j].el.volume = Math.max(0, targets[j].v0 * (1 - t)); } catch (e) { } }
      if (n >= steps) {
        clearInterval(timer);
        if (fadeTimer === timer) { fadeTimer = null; fadeOutActive = false; }
        for (var k = 0; k < targets.length; k++) { try { if (pauseAfter !== false) targets[k].el.pause(); targets[k].el.volume = 0; } catch (e) { } }
        if (root.MUSIC && (!root.MUSIC.src || (cur && root.MUSIC.src === cur.file))) root.MUSIC.playing = false;
      }
    }, 50);
    fadeTimer = timer;
  }'''
    assert t.count(old_out) == 1, 'crossfadeOutOnly'
    t = t.replace(old_out, new_out, 1)

    # 4) playTrack early return restores volume if duck/fade left it low? Keep simple: setMusicOn(true) clears fade & crossfades active slot
    old_on = '''    if (cfg.musicOn) { lastAnySwitch = 0; frame(true); }'''
    new_on = '''    if (cfg.musicOn) {
      clearFade(); lastAnySwitch = 0; frame(true);
      /* 开启时确保旧淡出定时器已取消，并把当前槽从残余音量平滑拉回目标音量 */
      if (cur && cur.el && !cur.el.paused && !cur.error && (!fadeTimer || (cur.el.volume || 0) < effVol() * 0.95)) crossfadeTo(cur.el, 420);
      syncMUSIC();
    }'''
    assert t.count(old_on) == 1, 'setMusicOn on branch'
    t = t.replace(old_on, new_on, 1)

    # 5) PATCHNOTES for 0.93.45 (html only)
    if is_html:
        old_pn = '"手机端左下角音乐浮标收拢为 34px 圆形播放指示钮（点开仍是完整音乐与音效设置弹层），不再遮挡行动卡片说明文字。"'
        assert t.count(old_pn) == 1, '09345 tune tail'
        new_pn = '"手机端左下角音乐浮标收拢为 36px 圆形播放指示钮（点开仍是完整音乐与音效设置弹层），不再遮挡行动卡片说明文字。",\n       "数值进度条补间：右侧属性条、派系条等 .bar 宽度变化时从旧值平滑过渡到新值，不再生硬跳变。",\n       "音乐开关竞态修复：关闭音乐改为双槽同时淡出到底并暂停（杜绝交叉淡化中途关音乐留下旧曲漏停）；重开音乐立即取消未跑完的淡出定时器并平滑回升音量，修复「关了又开仍被旧定时器暂停/关音乐后仍有残余音」。"'
        t = t.replace(old_pn, new_pn, 1)

    return t.replace('\n', nl)

with io.open('index.html', 'r', encoding='utf-8', newline='') as f:
    h = f.read()
h2 = patch_text(h, True)
with io.open('index.html', 'w', encoding='utf-8', newline='') as f:
    f.write(h2)

with io.open('_dev/av_v3/musicdyn.js', 'r', encoding='utf-8', newline='') as f:
    m = f.read()
m2 = patch_text(m, False)
with io.open('_dev/av_v3/musicdyn.js', 'w', encoding='utf-8', newline='') as f:
    f.write(m2)

print('fade race patch applied to index.html and _dev/av_v3/musicdyn.js')
