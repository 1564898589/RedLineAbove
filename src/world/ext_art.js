/* ============================================================
   HX.extArt —— 外部交付美术自动接入（0.25.0）
   ------------------------------------------------------------
   外部出图 AI 按《_dev/美术出图指令_给外部AI.md》的约定文件名把图丢进对应目录，
   本模块在首次用到时探测一次文件是否存在；探到就登记，界面自动改用位图；
   没探到就静默失败，保持现有矢量／程序化资产，不报错、不弹窗、不破版。
   约定路径（CONV）：
     ending : assets/endings/end-<fam>.jpg     结局专属画面 8 族（peak/fall/retire/reform/develop/people/death/family）
     world  : assets/world/world-bg.jpg        世界地图底图 1 张
     story  : assets/scenes/story-<key>.jpg    关键剧情插画 8 张（visit/flood/vote/talk/nego/road/treaty/retire）
     leader : portraits/intl-<id>.jpg          国家领导人肖像（33 国 id 见 intl_data.js）
     cover  : assets/music/<track-id>.jpg      配乐封面（曲目 id 见 music.js TRACKS）
     cap    : assets/scenes/intl-cap-<id>.jpg  各国首都实景（33 国 id；缺图回退程序矢量首都图）
   每个 (kind,key) 每次会话只探一次；探针可替换：_setProbe(fn(src, ok, err)) / _resetProbe()。
   挂载：window.HX.extArt
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  var STORY_KEYS = ["visit", "flood", "vote", "talk", "nego", "road", "treaty", "retire"];
  var CONV = {
    ending: function (k) { return "assets/endings/end-" + k + ".jpg"; },
    world: function (k) { return k === "bg" ? "assets/world/world-bg.jpg" : ""; },
    story: function (k) { return STORY_KEYS.indexOf(k) >= 0 ? "assets/scenes/story-" + k + ".jpg" : ""; },
    leader: function (k) { return "portraits/intl-" + k + ".jpg"; },
    cover: function (k) { return "assets/music/" + k + ".jpg"; },
    cap: function (k) { return "assets/scenes/intl-cap-" + k + ".jpg"; }
  };
  var FOUND = {};    /* "kind:key" -> url */
  var TRIED = {};    /* "kind:key" -> true（探过没命中，不再重复请求） */
  var PROBING = {};  /* "kind:key" -> true */
  var CB = {};       /* "kind:key" -> [fn(ok)] */
  var probeFn = null;

  function validKey(k) { return typeof k === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(k); }
  function path(kind, key) {
    if (!CONV[kind] || !validKey(key)) return "";
    try { return CONV[kind](key) || ""; } catch (e) { return ""; }
  }
  function tag(kind, key) { return kind + ":" + key; }
  function has(kind, key) { return !!FOUND[tag(kind, key)]; }
  function url(kind, key) { return FOUND[tag(kind, key)] || ""; }

  function defaultProbe(src, ok, err) {
    var im = new Image(), done = false;
    function fin(fn) { if (done) return; done = true; try { im.onload = null; im.onerror = null; } catch (e) { } fn(); }
    im.onload = function () { fin(ok); };
    im.onerror = function () { fin(err); };
    try { im.src = src; } catch (e) { fin(err); }
    setTimeout(function () { fin(err); }, 8000);
  }

  /* 探测一个约定文件；cb(ok) 在命中/未命中后回调（同一文件并发调用共用一次探测） */
  function probe(kind, key, cb) {
    var p = path(kind, key);
    if (!p) { if (typeof cb === "function") { try { cb(false); } catch (e) { } } return; }
    var t = tag(kind, key);
    if (FOUND[t]) { if (typeof cb === "function") { try { cb(true); } catch (e) { } } return; }
    if (TRIED[t]) { if (typeof cb === "function") { try { cb(false); } catch (e) { } } return; }
    if (PROBING[t]) { if (typeof cb === "function") (CB[t] = CB[t] || []).push(cb); return; }
    PROBING[t] = true;
    CB[t] = typeof cb === "function" ? [cb] : [];
    function finish(ok) {
      PROBING[t] = false;
      TRIED[t] = true;
      if (ok) FOUND[t] = p;
      var list = CB[t] || []; CB[t] = [];
      for (var i = 0; i < list.length; i++) { try { list[i](!!ok); } catch (e) { } }
    }
    try { (probeFn || defaultProbe)(p, function () { finish(true); }, function () { finish(false); }); }
    catch (e) { finish(false); }
  }
  function probeAll(kind, keys, cb) {
    var left = (keys || []).length, any = false;
    if (!left) { if (typeof cb === "function") cb(false); return; }
    keys.forEach(function (k) {
      probe(kind, k, function (ok) {
        if (ok) any = true;
        if (--left <= 0 && typeof cb === "function") { try { cb(any); } catch (e) { } }
      });
    });
  }
  /* 探到后在指定屏幕上重画一次（避免首次渲染先出矢量、之后不刷新）。
     同帧多张图先后探到（一次列国三十三张首都图）合并成一帧一次：
     每张图探到都同步重画时，重画又会给其余未完成的图再登记回调，回调成倍膨胀直至卡死。 */
  var rafId = 0;
  function rerenderIf(cond) {
    try {
      if (!cond || !cond() || rafId) return;
      var go = function () {
        rafId = 0;
        try { if (typeof root.render === "function") root.render(); } catch (e2) { }
      };
      rafId = root.setTimeout(go, 0);
    } catch (e) { }
  }

  HX.extArt = {
    STORY_KEYS: STORY_KEYS, CONV: CONV,
    path: path, has: has, url: url, probe: probe, probeAll: probeAll, rerenderIf: rerenderIf,
    _found: function () { return FOUND; },
    _setProbe: function (fn) { probeFn = fn || null; },
    _resetProbe: function () { FOUND = {}; TRIED = {}; PROBING = {}; CB = {}; probeFn = null; }
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
