/* core —— 命名空间 / 确定性随机 / 哈希 / 日期 / 数字格式 / 通用工具 */
(function () {
  var root = typeof window !== "undefined" ? window : globalThis;
  var HX = root.HX = root.HX || {};

  HX.VERSION = "2.0.0";
  HX.SAVE_FORMAT = 2;
  HX.DAY0 = Date.UTC(2027, 0, 4); /* 2027-01-04 周一 */
  HX.MS_DAY = 86400000;

  function hash(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    function next() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var r = {
      next: next,
      int: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      range: function (lo, hi) { return lo + next() * (hi - lo); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      chance: function (p) { return next() < p; },
      gauss: function () { var u = 0, v = 0; while (u === 0) u = next(); while (v === 0) v = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      shuffle: function (arr) { var a2 = arr.slice(); for (var i = a2.length - 1; i > 0; i--) { var j = Math.floor(next() * (i + 1)); var t = a2[i]; a2[i] = a2[j]; a2[j] = t; } return a2; },
      fork: function (tag) { return rng(hash(String(a) + "|" + tag)); }
    };
    return r;
  }
  function seedRng(s) { return rng(hash(s)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function round(v, d) { var m = Math.pow(10, d || 0); return Math.round(v * m) / m; }
  function deep(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;";
    });
  }
  function dateOf(day) {
    var d = new Date(HX.DAY0 + day * HX.MS_DAY);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(), day: day };
  }
  function dayOf(y, m, d) { return Math.round((Date.UTC(y, m - 1, d || 1) - HX.DAY0) / HX.MS_DAY); }
  function yearOf(day) { return dateOf(day).y; }
  function fmtDate(day) { var t = dateOf(day); return t.y + "年" + t.m + "月" + t.d + "日"; }
  function fmtYM(day) { var t = dateOf(day); return t.y + "年" + t.m + "月"; }
  function fmtMD(day) { var t = dateOf(day); return t.m + "月" + t.d + "日"; }

  function comma(n) {
    var s = String(Math.round(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  /* 金额统一以「万元」入参 */
  function fmtMoney(wan, dec) {
    var neg = wan < 0 ? "-" : ""; var v = Math.abs(wan);
    if (v >= 1e8) return neg + (v / 1e8).toFixed(dec == null ? 2 : dec) + "万亿元";
    if (v >= 1e4) return neg + (v / 1e4).toFixed(dec == null ? 1 : dec) + "亿元";
    if (v >= 1) return neg + comma(v) + "万元";
    return neg + comma(v * 10000) + "元";
  }
  function fmtPop(n) {
    var v = Math.abs(n);
    if (v >= 1e8) return (n / 1e8).toFixed(2) + "亿人";
    if (v >= 1e4) return (n / 1e4).toFixed(1) + "万人";
    return comma(n) + "人";
  }
  function fmtPct(v, d) { return (v * 100).toFixed(d == null ? 1 : d) + "%"; }
  function fmtSigned(v, d) { return (v > 0 ? "+" : "") + (d == null ? Math.round(v) : v.toFixed(d)); }

  function pick(r, arr) { return arr[Math.floor(r.next() * arr.length)]; }
  function sel(arr, fn) { var o = []; for (var i = 0; i < arr.length; i++) { var v = fn(arr[i]); if (v) o.push(v); } return o; }

  HX.util = {
    hash: hash, rng: rng, seedRng: seedRng, clamp: clamp, lerp: lerp, round: round, deep: deep, esc: esc,
    dateOf: dateOf, dayOf: dayOf, yearOf: yearOf, fmtDate: fmtDate, fmtYM: fmtYM, fmtMD: fmtMD,
    fmtMoney: fmtMoney, fmtPop: fmtPop, fmtPct: fmtPct, fmtSigned: fmtSigned, comma: comma, pick: pick, sel: sel
  };
  HX.hash = hash; HX.rng = rng; HX.seedRng = seedRng; HX.clamp = clamp; HX.lerp = lerp; HX.round = round;
  HX.deep = deep; HX.esc = esc; HX.dateOf = dateOf; HX.dayOf = dayOf; HX.yearOf = yearOf;
  HX.fmtDate = fmtDate; HX.fmtYM = fmtYM; HX.fmtMD = fmtMD; HX.fmtMoney = fmtMoney; HX.fmtPop = fmtPop;
  HX.fmtPct = fmtPct; HX.comma = comma;

  /* 简单发布订阅：引擎 → UI 刷新、事件提示 */
  HX.bus = {
    _h: {},
    on: function (name, fn) { (this._h[name] = this._h[name] || []).push(fn); return fn; },
    off: function (name, fn) { var a = this._h[name]; if (!a) return; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); },
    emit: function (name, data) { var a = this._h[name]; if (!a) return; for (var i = 0; i < a.length; i++) { try { a[i](data); } catch (e) { if (root.console) console.error(e); } } }
  };
})();
