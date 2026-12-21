/* ============================================================
   HX.poker —— 德州扑克（无限注）牌桌：规则引擎 · NPC 牌风 · 牌桌界面
   ------------------------------------------------------------
   · 一套真规则：52 张牌、独立洗牌、位置与盲注轮转、无限注下注轮
     （最少加注额、全押不足额、四条街闭合判定）、主池与多边池拆分、
     7 选 5 牌型评估、平局均分、只剩一人直接收池。
   · 一场真牌局：玩家自己看底牌、自己决定弃/过/跟/加/全押；NPC 按
     牌风（激进/保守/计算/情绪/新手）用公开信息与本家底牌做决策，
     底池赔率与胜率是真算的（蒙特卡洛只抽"看不见的牌"，不读别人的底牌）。
   · 一块真账：筹码在"座位—下注—底池"之间只搬不造；每局开始记下
     全桌筹码总额，任何一步 座位筹码 + 下注 + 底池 都等于这个总额。
   · 风险线：每局结算写进 G.pokerLog（局号、场地、底池、你净输赢、
     同桌的人、风险档与依据）；输赢、补码欠账同时写一条风闻（pushLog）。
     官员身份、会所私局、同桌熟人、大底池都会把这一局的"可被查"程度抬高，
     但正常娱乐不自动处罚 —— 这里只留事实，处置归纪律与事件系统。
   · 存档：G.poker 是纯 JSON（座位/牌/底池/街/轮次/日志），中途存档可恢复；
     旧档没有 G.poker 就是"还没上过桌"。
     ★ 主线程插入时，宿主 SAVE_DEFAULTS 需补两格：
         poker: null,      // 当前牌桌（无则 null）
         pokerLog: [],     // 历次牌局结算台账
   · 依赖的宿主全局：G、findNpc、toast、save、render、esc、fin、absYear、
     pushLog、deep、clamp、ROLES[G.rank]、PC_ID；随机只用 new RNG(seed)，
     种子由 G.seed + 局号/座位/街 派生，不碰世界随机流。
   · 头像：NPC 用 npcFaceHtml（人物档案现有肖像），玩家用 officialPortraitHtml；
     都取不到就用姓名首字占位。
   · 对外接口：HX.poker.open(seatCount,buyIn) / screenHtml() / act(kind,amount)
     / quick(kind) / state() / close()；下划线开头的 _eval/_pots/_force 等
     是给探针与自测用的引擎钩子。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};

  /* ---------- 小工具（宿主有就用宿主的） ---------- */
  function fin(v, d) {
    try { if (typeof root.fin === "function") return root.fin(v, d); } catch (e) { }
    v = +v; return isFinite(v) ? v : d;
  }
  function clamp(v, a, b) {
    try { if (typeof root.clamp === "function") return root.clamp(v, a, b); } catch (e) { }
    v = +v; if (!isFinite(v)) v = a; return v < a ? a : v > b ? b : v;
  }
  function E(s) {
    try { if (typeof root.esc === "function") return root.esc(s); } catch (e) { }
    return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  function ay() {
    try { if (typeof root.absYear === "function") return root.absYear(); } catch (e) { }
    try { return fin(root.G && root.G.year, 1); } catch (e2) { return 1; }
  }
  function fmt(v) {
    v = Math.round(fin(v, 0));
    var neg = v < 0, n = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + n;
  }
  function tst(msg) { try { if (typeof root.toast === "function") root.toast(msg); } catch (e) { } }
  function callSave() { try { if (typeof root.save === "function") root.save(); } catch (e) { } }
  function callRender() { try { if (typeof root.render === "function") root.render(); } catch (e) { } }
  function pushLog(text, cls) { try { if (typeof root.pushLog === "function") root.pushLog(text, cls); } catch (e) { } }
  function pcName() {
    try { return String((root.G && root.G.pcName) || "你"); } catch (e) { return "你"; }
  }
  function roleTitle() {
    try {
      var R = root.ROLES && root.ROLES[fin(root.G && root.G.rank, 0)];
      return R ? R.title : "干部";
    } catch (e) { return "干部"; }
  }
  /* ---------- 个人资金接口（V10.1 §27：扑克筹码即现金桌） ----------
     opts.cash 为真时，上桌买入/补码从现金户扣、离桌把剩余筹码退回现金；
     扣不动就不让上桌（提示先去银行取现）。探针与自测不带 opts.cash，
     不碰个人账，牌桌守恒断言不受影响。 */
  function W_(G) {
    try { return (root.HX && root.HX.wealth && root.HX.wealth.ensure) ? root.HX.wealth.ensure(G) : null; } catch (e) { return null; }
  }
  function cashOf(G) { var W = W_(G); return W ? fin(W.cash, 0) : 0; }
  function cashOut(G, amt, key, note) {
    if (!(amt > 0)) return { ok: true };
    try { return root.HX.wealth.post(G, { from: "cash", to: "ext", amt: amt, t: "poker", key: key, note: note }); }
    catch (e) { return { ok: true, bypass: 1 }; }
  }
  function cashIn(G, amt, key, note) {
    if (!(amt > 0)) return { ok: true };
    try { return root.HX.wealth.post(G, { from: "ext", to: "cash", amt: amt, t: "poker", key: key, note: note }); }
    catch (e) { return { ok: true, bypass: 1 }; }
  }
  function hashSeed(s) {
    s = String(s); var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  /* 随机只用宿主那支 new RNG(seed)，种子由事实派生 —— 同档同局同街，动作可复现 */
  function mkRng(tag) {
    var seed = hashSeed((fin(root.G && root.G.seed, 1) | 0) + "|pk|" + tag);
    try { if (typeof root.RNG === "function") return new root.RNG(seed); } catch (e) { }
    var a = seed | 0;
    var next = function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return {
      next: next,
      range: function (x, y) { return x + Math.floor(next() * (y - x + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length) % arr.length]; },
      chance: function (p) { return next() < p; }
    };
  }

  /* ---------- 牌 ---------- */
  var SUIT = ["♠", "♥", "♦", "♣"];
  var STREET_N = { pre: "翻牌前", flop: "翻牌", turn: "转牌", river: "河牌", showdown: "摊牌" };
  function rank(c) { return (c % 13) + 2; }
  function suit(c) { return Math.floor(c / 13); }
  function rankTxt(r) { return r === 14 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r); }
  function cardTxt(c) { return rankTxt(rank(c)) + SUIT[suit(c)]; }
  function isRed(c) { var s = suit(c); return s === 1 || s === 2; }
  function freshDeck() { var d = []; for (var i = 0; i < 52; i++) d.push(i); return d; }
  function shuffle(d, rng) {
    d = d.slice();
    for (var i = d.length - 1; i > 0; i--) {
      var j = Math.floor(rng.next() * (i + 1));
      var t = d[i]; d[i] = d[j]; d[j] = t;
    }
    return d;
  }
  function parseCard(str) {
    str = String(str == null ? "" : str).trim();
    if (!str) return -1;
    var su = str.slice(-1).toLowerCase();
    var rk = str.slice(0, -1).toUpperCase();
    var R = { A: 14, K: 13, Q: 12, J: 11, T: 10 };
    var r = R[rk] || parseInt(rk, 10);
    var S = { s: 0, h: 1, d: 2, c: 3 };
    if (!(r >= 2 && r <= 14) || S[su] === undefined) return -1;
    return (r - 2) + S[su] * 13;
  }
  function parseCards(arr) { return (arr || []).map(parseCard).filter(function (c) { return c >= 0; }); }
  function cardHtml(c, cls) {
    return '<span class="pk-card' + (isRed(c) ? " red" : "") + (cls ? " " + cls : "") + '">'
      + '<b>' + rankTxt(rank(c)) + '</b><i>' + SUIT[suit(c)] + '</i></span>';
  }
  function backHtml(cls) { return '<span class="pk-card back' + (cls ? " " + cls : "") + '"></span>'; }

  /* ---------- 牌型：7 选 5 ---------- */
  var CAT_NAME = ["高牌", "一对", "两对", "三条", "顺子", "同花", "葫芦", "四条", "同花顺"];
  function straightHigh(rs) {
    var u = [], i;
    for (i = 0; i < rs.length; i++) if (u.indexOf(rs[i]) < 0) u.push(rs[i]);
    u.sort(function (a, b) { return b - a; });
    if (u.indexOf(14) >= 0) u.push(1);            /* A2345 的轮子 */
    var run = 1;
    for (i = 1; i < u.length; i++) {
      if (u[i] === u[i - 1] - 1) {
        run++;
        if (run >= 5) return u[i] + 4;
      } else run = 1;
    }
    return 0;
  }
  function cmpScore(a, b) {
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var x = a[i] === undefined ? -1 : a[i], y = b[i] === undefined ? -1 : b[i];
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function eval5(cs) {
    var rs = [], cnt = {}, suits = {}, i;
    for (i = 0; i < cs.length; i++) {
      var r = rank(cs[i]), s = suit(cs[i]);
      rs.push(r); cnt[r] = (cnt[r] || 0) + 1; suits[s] = (suits[s] || 0) + 1;
    }
    rs.sort(function (a, b) { return b - a; });
    var flush = false;
    for (var k in suits) if (suits[k] === 5) flush = true;
    var sh = straightHigh(rs);
    var groups = [];
    for (var rk in cnt) groups.push({ r: +rk, n: cnt[rk] });
    groups.sort(function (a, b) { return b.n - a.n || b.r - a.r; });
    var score, cat;
    if (flush && sh) { cat = 8; score = [8, sh]; }
    else if (groups[0].n === 4) { cat = 7; score = [7, groups[0].r, groups[1].r]; }
    else if (groups[0].n === 3 && groups[1] && groups[1].n === 2) { cat = 6; score = [6, groups[0].r, groups[1].r]; }
    else if (flush) { cat = 5; score = [5].concat(rs); }
    else if (sh) { cat = 4; score = [4, sh]; }
    else if (groups[0].n === 3) {
      cat = 3;
      score = [3, groups[0].r];
      groups.slice(1).forEach(function (g) { score.push(g.r); });
    } else if (groups[0].n === 2 && groups[1] && groups[1].n === 2) {
      cat = 2;
      var hi = Math.max(groups[0].r, groups[1].r), lo = Math.min(groups[0].r, groups[1].r);
      score = [2, hi, lo, groups[2] ? groups[2].r : 0];
    } else if (groups[0].n === 2) {
      cat = 1;
      score = [1, groups[0].r];
      groups.slice(1).forEach(function (g) { score.push(g.r); });
    } else { cat = 0; score = [0].concat(rs); }
    return { cat: cat, score: score, name: CAT_NAME[cat], best: cs.slice() };
  }
  function combos5(cards) {
    var out = [], n = cards.length;
    if (n < 5) { out.push(cards.slice()); return out; }
    for (var a = 0; a < n - 4; a++)
      for (var b = a + 1; b < n - 3; b++)
        for (var c = b + 1; c < n - 2; c++)
          for (var d = c + 1; d < n - 1; d++)
            for (var e = d + 1; e < n; e++)
              out.push([cards[a], cards[b], cards[c], cards[d], cards[e]]);
    return out;
  }
  /* 传 5–7 张，返回最佳五张与牌型 */
  function evalBest(cards) {
    var best = null, all = combos5(cards || []);
    for (var i = 0; i < all.length; i++) {
      var ev = eval5(all[i]);
      if (!best || cmpScore(ev.score, best.score) > 0) best = ev;
    }
    return best || { cat: 0, score: [0], name: "高牌", best: [] };
  }

  /* ---------- 边池 ---------- */
  function buildPots(seats) {
    var levels = [], i;
    for (i = 0; i < seats.length; i++) {
      var amt = Math.max(0, Math.round(fin(seats[i].total, 0)));
      if (amt > 0 && levels.indexOf(amt) < 0) levels.push(amt);
    }
    levels.sort(function (a, b) { return a - b; });
    var pots = [], prev = 0;
    for (var li = 0; li < levels.length; li++) {
      var L = levels[li], cnt = 0, elig = [];
      for (i = 0; i < seats.length; i++) {
        if (Math.max(0, Math.round(fin(seats[i].total, 0))) >= L) {
          cnt++;
          if (!seats[i].folded) elig.push(i);
        }
      }
      var pot = (L - prev) * cnt;
      prev = L;
      if (pot <= 0) continue;
      var last = pots[pots.length - 1];
      if (last && last.elig.length === elig.length && last.elig.every(function (x, k) { return x === elig[k]; })) last.amt += pot;
      else pots.push({ amt: pot, elig: elig });
    }
    return pots;
  }

  /* ---------- 牌桌状态 ---------- */
  var MANUAL = false;          /* 探针/自测置 true：不挂计时器，自己 step() */
  var TIMER = null;
  function G_() { return root.G; }
  function H_() { var G = G_(); return G && G.poker ? G.poker : null; }
  function ensureLog(G) {
    if (!G) return [];
    if (!Array.isArray(G.pokerLog)) G.pokerLog = [];
    return G.pokerLog;
  }
  function venueOf(G) {
    var rank = fin(G && G.rank, 0);
    if (rank >= 9) return "机关内部的活动室";
    if (rank >= 5) return "城郊会所的小包间";
    if (rank >= 3) return "宾馆八楼的包间";
    return "临街的棋牌室";
  }
  function tagOf(npc) {
    if (!npc) return "牌友";
    if (npc.closeTag === "boss") return "你的领导";
    if (npc.closeTag === "peer") return "同僚";
    if (npc.closeTag === "rival") return "对头";
    if (npc.closeTag === "disc") return "对家";
    if (npc.closeTag === "staff") return "下属";
    if (npc.closeTag === "appointee") return "你提的人";
    if (npc.close) return "熟人";
    return "牌友";
  }
  function familiarOf(npc) { return !!(npc && (npc.close || npc.closeTag)); }
  var GUEST_NAMES = ["老赵", "小马", "阿康", "戴眼镜的男人", "穿灰夹克的人", "茶馆老板"];
  function pickNpcs(G, k, rng) {
    var pool = (G && G.world && G.world.npcs ? G.world.npcs : []).filter(function (n) {
      return n && n.alive !== false && n.status !== "dead";
    });
    var close = [], rest = [], i;
    for (i = 0; i < pool.length; i++) (pool[i].close ? close : rest).push(pool[i]);
    close = shuffle(close, rng); rest = shuffle(rest, rng);
    var out = close.concat(rest).slice(0, k);
    var used = {};
    out.forEach(function (n) { used[n.name] = 1; });
    for (var gi = 0; out.length < k && gi < 40; gi++) {
      var nm = GUEST_NAMES[gi % GUEST_NAMES.length] + (gi >= GUEST_NAMES.length ? (gi + 1) : "");
      if (used[nm]) continue;
      used[nm] = 1;
      out.push({ id: "pkguest" + (gi + 1), name: nm, guest: true, styleSeed: gi + 1 });
    }
    return out;
  }
  function freshSeat(o) {
    return {
      id: o.id, name: o.name, isMe: !!o.isMe, tag: o.tag || "牌友", fam: !!o.fam,
      style: o.style || "计算", stack: Math.max(0, Math.round(fin(o.stack, 0))),
      bet: 0, total: 0, folded: false, allIn: false, acted: false,
      cards: [], mood: 0, last: "", say: "", h0: 0, payout: 0, rebuys: 0
    };
  }

  /* ---------- 开局 / 离桌 ---------- */
  function open(seatCount, buyIn, opts) {
    var G = G_();
    if (!G) return { ok: false, err: "还没有开局" };
    var n = Math.round(fin(seatCount, 4)); n = clamp(n, 2, 6);
    var bi = Math.round(fin(buyIn, 1000)); bi = clamp(bi, 40, 5000000);
    var useCash = !!(opts && opts.cash);
    if (useCash && cashOf(G) + 0.005 < bi)
      return { ok: false, err: "现金不够：上桌买入 " + fmt(bi) + "，手头现金只有 " + fmt(cashOf(G)) + "。先去银行取现。" };
    var bb = Math.max(1, Math.round(bi / 100));
    var sb = Math.max(1, Math.round(bb / 2));
    var rng = mkRng("open|" + n + "|" + bi);
    var H = {
      v: 1, on: true, venue: venueOf(G), seatCount: n, buyIn: bi, sb: sb, bb: bb,
      handNo: 0, button: -1, sbSeat: 1 % n, bbSeat: 2 % n,
      street: "pre", board: [], boardHist: [], deck: [], pot: 0,
      currentBet: 0, minRaise: bb, turn: 0, status: "idle",
      handTotal: 0, actCount: 0,
      seats: [], hlog: [], hist: [], result: null,
      stat: { hands: 0, won: 0, fold: 0, raise: 0, allin: 0, invested: 0, got: 0, net: 0 },
      fast: false, debt: 0, riskLog: [], cashMode: useCash, cashIn: useCash ? bi : 0
    };
    H.seats.push(freshSeat({
      id: (typeof root.PC_ID === "string" ? root.PC_ID : "pc"), name: pcName(), isMe: true,
      tag: roleTitle(), fam: false, style: "你", stack: bi
    }));
    var picks = pickNpcs(G, n - 1, rng);
    for (var i = 0; i < picks.length; i++) {
      var npc = picks[i];
      var st = npc.guest ? ["激进", "保守", "计算", "情绪", "新手"][(npc.styleSeed || i) % 5] : styleOf(npc);
      H.seats.push(freshSeat({
        id: npc.id, name: npc.name, isMe: false, tag: tagOf(npc), fam: familiarOf(npc),
        style: st, stack: bi
      }));
    }
    while (H.seats.length < n) {
      H.seats.push(freshSeat({ id: "pkguest" + H.seats.length, name: "牌友" + H.seats.length, style: "新手", stack: bi }));
    }
    if (useCash) {
      var rIn = cashOut(G, bi, "pokerIn|" + fin(G.seed, 0) + "|" + ay() + "|" + fin(G.month, 1) + "|" + (ensureLog(G).length) + "|" + bi,
        "上桌买入 " + fmt(bi) + "（" + H.venue + "）");
      if (!rIn.ok) return { ok: false, err: rIn.err || "现金不够买码" };
      pushLog("上桌买入 " + fmt(bi) + "，现金户扣账。", "");
    }
    G.poker = H;
    G.screen = "poker";
    ensureLog(G);
    startHand(H);
    afterChange();
    return { ok: true };
  }

  function close() {
    var G = G_(), H = H_();
    if (!G) return { ok: false, err: "还没有开局" };
    if (!H) {
      if (G.screen === "poker") { G.screen = null; callSave(); callRender(); }
      return { ok: true };
    }
    /* 中途离席也算弃牌：把这一局按规矩走完，不许把筹码留在半空 */
    if (H.status === "betting") {
      if (H.turn === 0 && !H.seats[0].folded && !H.seats[0].allIn) doAction(H, 0, "fold");
      var guard = 0;
      while (H.status === "betting" && guard++ < 60) {
        var idx = H.turn;
        var s = H.seats[idx];
        if (!s) break;
        var d = aiDecide(H, s);
        var r = doAction(H, idx, d.kind, d.amount);
        if (!r.ok) doAction(H, idx, H.currentBet > s.bet ? "call" : "check");
      }
    }
    if (H.status !== "over") {
      /* 实在走不完（比如全桌只剩一个人）：把底池按最后一位未弃牌者收掉 */
      var live = H.seats.filter(function (x) { return !x.folded; });
      if (live.length) {
        collect(H);
        live[0].stack += H.pot;
        H.pot = 0;
      }
    }
    H.on = false;
    if (H.cashMode) {
      var left = Math.max(0, Math.round(fin(H.seats[0] && H.seats[0].stack, 0)));
      var net = left - fin(H.cashIn, 0);
      var rOut = cashIn(G, left, "pokerOut|" + fin(G.seed, 0) + "|" + ay() + "|" + fin(G.month, 1) + "|" + H.handNo + "|" + left,
        "离桌：带回 " + fmt(left) + "（净" + (net >= 0 ? "+" : "") + fmt(net) + "）");
      if (rOut.ok && !rOut.dup) {
        pushLog("离桌：带回 " + fmt(left) + "，这一场净" + (net >= 0 ? "赢 " : "输 ") + fmt(Math.abs(net)) + "。", net >= 0 ? "" : "warn");
      }
    }
    G.poker = null;
    if (G.screen === "poker") G.screen = null;
    callSave(); callRender();
    return { ok: true };
  }

  /* ---------- 一手牌 ---------- */
  function startHand(H) {
    var G = G_();
    H.handNo++;
    H.button = (H.button + 1) % H.seatCount;
    H.board = [];
    H.boardHist = [{ street: "pre", board: [] }];
    H.deck = shuffle(freshDeck(), mkRng("deal|" + H.handNo + "|" + fin(G && G.seed, 1)));
    H.pot = 0; H.currentBet = 0; H.minRaise = H.bb;
    H.street = "pre"; H.status = "betting"; H.result = null; H.actCount = 0;
    H.hlog = [];
    H.handTotal = 0;
    H.seats.forEach(function (s, i) {
      s.h0 = s.stack; s.handTotal = 0;
      s.bet = 0; s.total = 0; s.acted = false; s.allIn = false;
      s.cards = []; s.last = ""; s.say = ""; s.payout = 0;
      s.folded = s.stack <= 0;
      if (s.folded) s.last = "空座";
      H.handTotal += s.stack;
    });
    /* 空码的 NPC 起身换一次码（只一次），牌桌才不至于越打越空 */
    H.seats.forEach(function (s) {
      if (!s.isMe && s.stack <= 0 && !s.rebuys) {
        s.stack = H.buyIn; s.folded = false; s.rebuys = 1; s.h0 += H.buyIn;
        s.last = "换了码";
        say(H, "pre", s.name + "起身换了一手码，重新坐回来。");
        H.handTotal += H.buyIn;
      }
    });
    var live = H.seats.filter(function (s) { return s.stack > 0; });
    if (live.length < 2) {
      H.status = "over";
      H.result = { type: "empty", note: "牌桌上凑不齐两个人了", pots: [] };
      return;
    }
    H.sbSeat = H.seatCount === 2 ? H.button : (H.button + 1) % H.seatCount;
    H.bbSeat = (H.sbSeat + 1) % H.seatCount;
    postBlind(H, H.sbSeat, H.sb, "SB");
    postBlind(H, H.bbSeat, H.bb, "BB");
    /* 发底牌：一人一张轮着发两圈 */
    var guard = 0;
    for (var round = 0; round < 2; round++) {
      for (var k = 0; k < H.seatCount; k++) {
        var idx = (H.sbSeat + k) % H.seatCount;
        var s = H.seats[idx];
        if (s.folded || guard++ > 40) continue;
        s.cards.push(H.deck.pop());
      }
    }
    H.currentBet = H.bb;
    H.minRaise = H.bb;
    H.turn = firstPre(H);
    say(H, "pre", "【翻牌前】盲注 " + fmt(H.sb) + "/" + fmt(H.bb) + "。你拿到 "
      + H.seats[0].cards.map(cardTxt).join(" ") + "。");
    if (H.seats[0].folded) say(H, "pre", "你这一手没有码，先看着。");
  }
  function postBlind(H, idx, amt, tag) {
    var s = H.seats[idx];
    if (!s || s.folded) return;
    var pay = Math.min(amt, s.stack);
    if (pay > 0) {
      s.stack -= pay; s.bet += pay; s.total += pay;
      if (s.stack <= 0) s.allIn = true;
      say(H, "pre", s.name + "下" + (tag === "SB" ? "小盲 " : "大盲 ") + fmt(pay) + (s.allIn ? "（全押）" : "") + "。");
    }
  }
  function firstPre(H) {
    var start = H.seatCount === 2 ? H.sbSeat : (H.button + 3) % H.seatCount;
    for (var i = 0; i < H.seatCount; i++) {
      var idx = (start + i) % H.seatCount, s = H.seats[idx];
      if (s && !s.folded && !s.allIn) return idx;
    }
    return H.sbSeat;
  }
  function firstPost(H) {
    for (var i = 1; i <= H.seatCount; i++) {
      var idx = (H.button + i) % H.seatCount, s = H.seats[idx];
      if (s && !s.folded && !s.allIn) return idx;
    }
    return -1;
  }
  function needsAction(H, s) {
    return !s.folded && !s.allIn && (!s.acted || s.bet < H.currentBet);
  }
  function nextTurn(H, from) {
    for (var i = 1; i <= H.seatCount; i++) {
      var idx = (from + i) % H.seatCount;
      if (needsAction(H, H.seats[idx])) return idx;
    }
    return -1;
  }
  function anyNeeds(H) {
    return H.seats.some(function (s) { return needsAction(H, s); });
  }
  function sumBets(H) {
    var t = 0; H.seats.forEach(function (s) { t += fin(s.bet, 0); }); return t;
  }
  function collect(H) {
    H.seats.forEach(function (s) { if (s.bet > 0) { H.pot += s.bet; s.bet = 0; } });
  }
  function dealBoard(H, street) {
    var n = street === "flop" ? 3 : 1;
    if (H.deck.length) H.deck.pop();               /* 烧一张 */
    for (var i = 0; i < n && H.deck.length; i++) H.board.push(H.deck.pop());
    H.boardHist.push({ street: street, board: H.board.slice() });
    say(H, street, "【" + STREET_N[street] + "】公共牌 " + H.board.map(cardTxt).join(" ") + "。");
  }
  function endStreet(H) {
    collect(H);
    H.seats.forEach(function (s) { s.acted = false; });
    H.currentBet = 0; H.minRaise = H.bb; H.actCount = 0;
    if (H.street === "river") { showdown(H); return; }
    var nx = H.street === "pre" ? "flop" : H.street === "flop" ? "turn" : "river";
    H.street = nx;
    dealBoard(H, nx);
    var canAct = H.seats.filter(function (s) { return !s.folded && !s.allIn; });
    if (canAct.length <= 1) { runout(H); return; }
    H.turn = firstPost(H);
    if (H.turn < 0) runout(H);
  }
  function runout(H) {
    var guard = 0;
    while (H.street !== "river" && guard++ < 4) {
      var nx = H.street === "pre" ? "flop" : H.street === "flop" ? "turn" : "river";
      H.street = nx;
      dealBoard(H, nx);
    }
    showdown(H);
  }
  function afterAction(H) {
    if (H.status !== "betting") return;
    var live = H.seats.filter(function (s) { return !s.folded; });
    if (live.length <= 1) { foldWin(H); return; }
    if (!anyNeeds(H)) { endStreet(H); return; }
    var nx = nextTurn(H, H.turn);
    if (nx < 0) { endStreet(H); return; }
    H.turn = nx;
  }

  /* ---------- 动作 ---------- */
  function doAction(H, idx, kind, amount) {
    if (!H || H.status !== "betting") return { ok: false, err: "牌局不在下注中" };
    var s = H.seats[idx];
    if (!s) return { ok: false, err: "没有这个座位" };
    if (s.folded) return { ok: false, err: s.name + "已经弃牌" };
    if (s.allIn) return { ok: false, err: s.name + "已经全押，不再行动" };
    if (H.turn !== idx) return { ok: false, err: "还没轮到" + s.name };
    var toCall = Math.max(0, H.currentBet - s.bet);
    var maxTo = s.bet + s.stack;
    var nm = s.isMe ? "你" : s.name;

    if (kind === "call" && toCall <= 0) kind = "check";
    if (kind === "check") {
      if (toCall > 0) return { ok: false, err: "有人下注到 " + fmt(H.currentBet) + "，不能过牌" };
      s.acted = true;
      say(H, H.street, nm + "过牌。");
    } else if (kind === "fold") {
      s.folded = true; s.acted = true;
      say(H, H.street, nm + "弃牌。");
      if (s.isMe) H.stat.fold++;
    } else if (kind === "call") {
      var pay = Math.min(toCall, s.stack);
      s.stack -= pay; s.bet += pay; s.total += pay;
      if (s.stack <= 0) s.allIn = true;
      s.acted = true;
      say(H, H.street, nm + (s.allIn ? "全押跟注 " : "跟注 ") + fmt(pay) + (s.allIn ? "（码不够，只能到这儿）" : "") + "。");
    } else if (kind === "raise" || kind === "allin") {
      var to;
      if (kind === "allin") to = maxTo;
      else {
        to = Math.round(fin(amount, 0));
        if (!(to > 0)) return { ok: false, err: "加注金额不对" };
        if (to <= H.currentBet) return { ok: false, err: "加注至少要高于当前下注 " + fmt(H.currentBet) };
        if (to > maxTo) return { ok: false, err: "你只有 " + fmt(maxTo) + "，加不到 " + fmt(to) };
        var minTo = H.currentBet + H.minRaise;
        if (to < minTo && to < maxTo) return { ok: false, err: "最少要加注到 " + fmt(minTo) + "（还差 " + fmt(minTo - to) + "）" };
      }
      var pay2 = to - s.bet;
      if (!(pay2 > 0)) return { ok: false, err: "加注金额不够" };
      s.stack -= pay2; s.bet = to; s.total += pay2;
      var raiseBy = to - H.currentBet;
      var full = raiseBy >= H.minRaise;
      if (full) H.minRaise = raiseBy;
      if (to > H.currentBet) H.currentBet = to;
      if (s.stack <= 0) s.allIn = true;
      s.acted = true;
      /* 有人加注，先前过牌/跟注的人重新有事要做（全押的不再行动） */
      H.seats.forEach(function (x) {
        if (x !== s && !x.folded && !x.allIn && x.bet < H.currentBet) x.acted = false;
      });
      if (kind === "allin") {
        say(H, H.street, nm + "全押 " + fmt(to) + "。");
        if (s.isMe) H.stat.allin++;
      } else {
        say(H, H.street, nm + "加注至 " + fmt(to) + "。");
        if (s.isMe) H.stat.raise++;
      }
    } else return { ok: false, err: "没有这种操作" };

    H.actCount++;
    s.last = kind;
    afterAction(H);
    return { ok: true };
  }

  function say(H, street, text) {
    H.hlog.push({ st: street, t: text });
    if (H.hlog.length > 140) H.hlog.shift();
  }

  /* ---------- 结算 ---------- */
  function foldWin(H) {
    collect(H);
    var live = H.seats.filter(function (s) { return !s.folded; });
    var w = live[0];
    var amt = H.pot;
    if (w) { w.stack += amt; w.payout += amt; }
    H.pot = 0;
    H.status = "over";
    H.result = {
      type: "fold", potTotal: amt, pots: [{ amt: amt, winners: w ? [w.name] : [], ids: w ? [H.seats.indexOf(w)] : [] }],
      winners: w ? [w.name] : [], note: (w ? (w.isMe ? "都弃了，你直接收池" : "其余人都弃了，" + w.name + "收池") : "无人收池")
    };
    say(H, H.street, (w ? (w.isMe ? "其余人弃牌，你收下底池 " : "其余人弃牌，" + w.name + "收下底池 ") + fmt(amt) + "。" : "底池无人收。"));
    finishHand(H);
  }
  function showdown(H) {
    collect(H);
    var live = H.seats.filter(function (s) { return !s.folded; });
    var evals = {};
    live.forEach(function (s) { evals[s.id] = evalBest(s.cards.concat(H.board)); });
    var pots = buildPots(H.seats);
    var awards = [];
    H.seats.forEach(function (s) { s.payout = 0; });
    pots.forEach(function (p) {
      var best = null, winners = [];
      p.elig.forEach(function (i) {
        var s = H.seats[i], ev = evals[s.id];
        if (!ev) return;
        if (!best || cmpScore(ev.score, best) > 0) { best = ev.score; winners = [i]; }
        else if (cmpScore(ev.score, best) === 0) winners.push(i);
      });
      if (!winners.length) {
        for (var i = 0; i < H.seats.length; i++) if (!H.seats[i].folded) { winners = [i]; break; }
      }
      /* 零头按庄家左手起的第一位赢家先拿 */
      winners.sort(function (a, b) {
        return ((a - H.button + H.seatCount) % H.seatCount) - ((b - H.button + H.seatCount) % H.seatCount);
      });
      var share = Math.floor(p.amt / winners.length);
      var rem = p.amt - share * winners.length;
      winners.forEach(function (i, k) {
        var got = share + (k < rem ? 1 : 0);
        H.seats[i].stack += got;
        H.seats[i].payout += got;
      });
      awards.push({
        amt: p.amt,
        winners: winners.map(function (i) { return H.seats[i].name; }),
        ids: winners.slice(),
        handName: winners.length && evals[H.seats[winners[0]].id] ? evals[H.seats[winners[0]].id].name : ""
      });
    });
    var potTotal = 0;
    awards.forEach(function (a) { potTotal += a.amt; });
    H.pot = 0;
    H.status = "over";
    var hands = {};
    live.forEach(function (s) {
      var ev = evals[s.id];
      hands[s.id] = {
        name: s.name, cat: ev.cat, hand: ev.name,
        cards: s.cards.map(cardTxt), best: ev.best.map(cardTxt).join(" ")
      };
    });
    H.result = {
      type: "showdown", potTotal: potTotal, pots: awards, winners: awards.length ? awards[0].winners : [],
      hands: hands,
      note: "摊牌：" + awards.map(function (a) { return a.winners.join("、") + " " + a.handName + " 收 " + fmt(a.amt); }).join("；")
    };
    say(H, "river", "摊牌。" + H.result.note);
    finishHand(H);
  }
  /* 牌桌上的闲话：熟人会按输赢说一句，写进结算面板 */
  function tableTalk(H, meNet) {
    var pool = H.seats.filter(function (s) { return !s.isMe && s.fam; });
    if (!pool.length) pool = H.seats.filter(function (s) { return !s.isMe; });
    if (!pool.length) return "";
    var rng = mkRng("talk|" + H.handNo + "|" + Math.round(meNet));
    var s = rng.pick(pool);
    var line;
    if (meNet > 0) {
      line = rng.pick([
        "今天手气在你这边，见好就收。",
        "这一手算你狠，下回可没这么便宜。",
        "赢得干净，回头别到处说。"
      ]);
    } else if (meNet < 0) {
      line = rng.pick([
        "别急，牌桌上输赢都是常事。",
        "这一把我记住了，下局再看。",
        "手紧点，钱不是大风刮来的。"
      ]);
    } else {
      line = rng.pick(["平进平出，也算没白坐。", "凑个热闹，别当真。"]);
    }
    if (s.tag === "你的领导") line = (meNet > 0 ? "打得不错嘛，" : "牌品见人品，") + line;
    return s.name + "（" + s.tag + "）说：" + line;
  }
  function finishHand(H) {
    H.turn = -1;
    H.seats.forEach(function (s) {
      s.net = s.stack - s.h0;
      s.mood += s.net;
    });
    var me = H.seats[0];
    var meNet = me.stack - me.h0;
    H.stat.hands++;
    H.stat.invested += me.total;
    H.stat.got += me.payout;
    H.stat.net += meNet;
    if (me.payout > 0) H.stat.won++;
    H.result.me = { net: meNet, stack: me.stack, payout: me.payout };
    H.result.seats = H.seats.map(function (s) {
      return {
        i: H.seats.indexOf(s), id: s.id, name: s.name, isMe: s.isMe, stack: s.stack, net: s.net,
        total: s.total, payout: s.payout, folded: s.folded, cards: s.cards.map(cardTxt)
      };
    });
    H.result.talk = tableTalk(H, meNet);
    var short = "第" + H.handNo + "局：" + (meNet > 0 ? "赢 " + fmt(meNet) : meNet < 0 ? "输 " + fmt(-meNet) : "平") + "（底池 " + fmt(H.result.potTotal || 0) + "）";
    H.hist.push(short);
    if (H.hist.length > 24) H.hist.shift();
    recordHand(H);
    say(H, H.street, "—— 本局结束，" + (meNet > 0 ? "你净赢 " + fmt(meNet) : meNet < 0 ? "你净输 " + fmt(-meNet) : "你不输不赢") + "，剩 " + fmt(me.stack) + "。");
  }
  function recordHand(H) {
    var G = G_();
    if (!G || !H.result) return;
    var me = H.seats[0];
    var meNet = H.result.me ? H.result.me.net : 0;
    var potTotal = Math.round(fin(H.result.potTotal, 0));
    var fams = H.seats.filter(function (s) { return s.fam; }).map(function (s) { return s.name; });
    var risk = 0, why = [];
    if (fin(G.rank, 0) >= 3) { risk++; why.push("在职官员"); }
    if (/会所|包间/.test(H.venue)) { risk++; why.push("私局"); }
    if (fams.length) { risk++; why.push("同桌熟人"); }
    if (potTotal >= H.buyIn * 1.2) { risk++; why.push("底池不小"); }
    var riskTxt = risk >= 3 ? "高" : risk >= 2 ? "中" : "低";
    var note = "第" + H.handNo + "局，底池 " + fmt(potTotal) + "，你"
      + (meNet > 0 ? "净赢 " + fmt(meNet) : meNet < 0 ? "净输 " + fmt(-meNet) : "不输不赢")
      + (fams.length ? "；同桌有" + fams.join("、") : "") + "。" + (why.length ? "（" + why.join("、") + "）" : "");
    var entry = {
      n: H.handNo, y: ay(), m: fin(G.month, 1), venue: H.venue, type: H.result.type,
      buyIn: H.buyIn, sb: H.sb, bb: H.bb, pot: potTotal, net: Math.round(meNet),
      me: Math.round(me.stack), seats: H.seats.map(function (s) { return s.name; }),
      fam: fams, risk: riskTxt, why: why.join("、"), note: note
    };
    var L = ensureLog(G);
    L.push(entry);
    if (L.length > 80) L.splice(0, L.length - 80);
    var word = "牌桌第" + H.handNo + "局（" + H.venue + "）："
      + (meNet > 0 ? "你净赢 " + fmt(meNet) : meNet < 0 ? "你净输 " + fmt(-meNet) : "你不输不赢")
      + "，底池 " + fmt(potTotal);
    if (fams.length) word += "；同桌的" + fams.join("、") + "都看在眼里";
    if (riskTxt === "高") word += "。这桌人和这池钱，日后都可能被人翻出来说。";
    pushLog(word, meNet < 0 ? "warn" : (riskTxt === "高" ? "bad" : ""));
    H.riskLog.push({ n: H.handNo, risk: riskTxt, why: why.join("、") });
    if (H.riskLog.length > 24) H.riskLog.shift();
  }

  /* ---------- 牌风与决策 ---------- */
  var TRAIT_STYLE = {
    "锋芒毕露": "激进", "敢闯敢干": "激进", "雷厉风行": "激进",
    "谨小慎微": "保守", "明哲保身": "保守", "老成持重": "保守", "爱惜羽毛": "保守",
    "绵里藏针": "计算", "城府极深": "计算", "喜怒不形于色": "计算", "长袖善舞": "计算",
    "书生气重": "新手"
  };
  function styleOf(npc) {
    if (!npc) return "计算";
    if (TRAIT_STYLE[npc.trait]) return TRAIT_STYLE[npc.trait];
    var p = npc.persona || {};
    if (fin(p.guile, 0) >= 0.8) return "计算";
    if (fin(p.risk, 0) >= 0.66) return "激进";
    if (fin(p.risk, 1) <= 0.24) return "保守";
    if (fin(p.warm, 0) >= 0.6 && fin(p.amb, 0) >= 0.6) return "情绪";
    if (fin(p.amb, 1) <= 0.42 && fin(p.guile, 1) <= 0.5) return "新手";
    return "计算";
  }
  /* tight：主动下注的牌力门槛；margin：跟注所需的赔率富余；rEq：加注的牌力门槛 */
  var STYLE = {
    "激进": { tight: 0.40, margin: -0.06, rEq: 0.46, bluff: 0.28, raise: 0.66, size: 0.85, noise: 0.05, tilt: 0.4 },
    "保守": { tight: 0.62, margin: 0.10, rEq: 0.78, bluff: 0.04, raise: 0.14, size: 0.45, noise: 0.04, tilt: 0.1 },
    "计算": { tight: 0.52, margin: 0.02, rEq: 0.64, bluff: 0.12, raise: 0.42, size: 0.62, noise: 0.02, tilt: 0.05 },
    "情绪": { tight: 0.50, margin: 0.00, rEq: 0.60, bluff: 0.18, raise: 0.40, size: 0.70, noise: 0.09, tilt: 1.0 },
    "新手": { tight: 0.56, margin: 0.06, rEq: 0.70, bluff: 0.16, raise: 0.30, size: 0.60, noise: 0.16, tilt: 0.5 }
  };
  function preflopEq(cards, rng) {
    if (!cards || cards.length < 2) return 0.3;
    var a = rank(cards[0]), b = rank(cards[1]);
    var hi = Math.max(a, b), lo = Math.min(a, b), gap = hi - lo;
    var eq = 0.30 + (hi - 2) / 12 * 0.26 + (lo - 2) / 12 * 0.10;
    if (a === b) eq = 0.50 + hi / 14 * 0.28;
    if (suit(cards[0]) === suit(cards[1])) eq += 0.04;
    if (gap === 1) eq += 0.03; else if (gap === 2) eq += 0.015;
    if (hi >= 13 && lo >= 10) eq += 0.05;
    eq += (rng.next() - 0.5) * 0.05;
    return clamp(eq, 0.10, 0.92);
  }
  /* 只抽"看不见的牌"：自己的底牌与已发公共牌之外的全部牌，别人底牌与后续公共牌都随机 */
  function equityMC(H, seat, samples, rng) {
    var unseen = [];
    for (var c = 0; c < 52; c++) {
      if (seat.cards.indexOf(c) >= 0 || H.board.indexOf(c) >= 0) continue;
      unseen.push(c);
    }
    var opps = H.seats.filter(function (s) { return s !== seat && !s.folded; }).length;
    var need = opps * 2 + Math.max(0, 5 - H.board.length);
    if (unseen.length < need) return preflopEq(seat.cards, rng);
    var win = 0;
    for (var t = 0; t < samples; t++) {
      var pool = unseen.slice();
      for (var i = pool.length - 1; i > 0; i--) {
        var j = Math.floor(rng.next() * (i + 1));
        var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      }
      var p = 0, board = H.board.slice();
      var mine = seat.cards.concat(board);
      while (mine.length < 7 && p < pool.length) { board = board.concat([pool[p++]]); mine = seat.cards.concat(board); }
      var myScore = evalBest(mine).score;
      var lost = false, tied = false;
      for (var o = 0; o < opps; o++) {
        var hole = [pool[p++], pool[p++]];
        if (hole[0] === undefined || hole[1] === undefined) break;
        var sc = evalBest(hole.concat(board)).score;
        var cm = cmpScore(sc, myScore);
        if (cm > 0) { lost = true; break; }
        if (cm === 0) tied = true;
      }
      if (!lost) win += tied ? 0.5 : 1;
    }
    return win / samples;
  }
  function aiDecide(H, seat, rngOverride) {
    var rng = rngOverride || mkRng("ai|" + H.handNo + "|" + seat.id + "|" + H.street + "|" + fin(H.actCount, 0));
    var style = seat.style || "计算";
    var P = STYLE[style] || STYLE["计算"];
    var toCall = Math.max(0, H.currentBet - seat.bet);
    var pot = fin(H.pot, 0) + sumBets(H);
    var eq = H.board.length >= 3
      ? equityMC(H, seat, 28, rng)
      : preflopEq(seat.cards, rng);
    eq = clamp(eq + (rng.next() - 0.5) * P.noise, 0.02, 0.98);
    var maxTo = seat.bet + seat.stack;
    var minTo = H.currentBet + H.minRaise;
    var canRaise = maxTo >= minTo && seat.stack > toCall;

    /* 情绪型：连输上头、连赢松弛，但不越规则 */
    if (style === "情绪") {
      var m = clamp(fin(seat.mood, 0) / Math.max(1, H.buyIn * 3), -0.12, 0.12);
      eq = clamp(eq + m * P.tilt, 0.02, 0.98);
      if (seat.mood < -H.buyIn * 0.5 && rng.chance(0.28)) P = STYLE["激进"];
      else if (seat.mood > H.buyIn * 0.8 && rng.chance(0.22)) P = STYLE["保守"];
    }
    /* 新手：偶尔犯明显的错，但仍然只做合法动作 */
    if (style === "新手" && rng.chance(0.16)) {
      if (toCall > 0) return rng.chance(0.55) ? { kind: "call" } : { kind: "fold" };
      if (canRaise && rng.chance(0.4)) {
        var to0 = Math.min(maxTo, Math.max(minTo, H.currentBet + H.minRaise));
        return to0 >= maxTo ? { kind: "allin" } : { kind: "raise", amount: to0 };
      }
      return { kind: "check" };
    }

    if (toCall <= 0) {
      var wantBet = eq > P.tight + 0.08 || rng.chance(P.bluff);
      if (wantBet && canRaise && seat.stack > 0) {
        var size = Math.max(H.minRaise, Math.round(pot * P.size));
        var to = Math.min(maxTo, Math.max(minTo, H.currentBet + size));
        if (to >= maxTo) return { kind: "allin" };
        return { kind: "raise", amount: to };
      }
      return { kind: "check" };
    }

    var odds = toCall / (pot + toCall);
    var ev = eq - odds;
    /* 各牌风的参考线：保守要富余，激进敢贴价，计算按赔率，情绪随输赢漂 */
    if (ev < P.margin) {
      /* 敢诈唬的偶尔把弱牌打成加注，剩下的认输 */
      if (canRaise && rng.chance(P.bluff * 0.6)) {
        var toB = Math.min(maxTo, Math.max(minTo, H.currentBet + Math.max(H.minRaise, Math.round(pot * P.size))));
        return toB >= maxTo ? { kind: "allin" } : { kind: "raise", amount: toB };
      }
      return { kind: "fold" };
    }
    if (eq > P.rEq && canRaise && rng.chance(P.raise)) {
      var toR = Math.min(maxTo, Math.max(minTo, H.currentBet + Math.max(H.minRaise, Math.round(pot * P.size))));
      return toR >= maxTo ? { kind: "allin" } : { kind: "raise", amount: toR };
    }
    return { kind: "call" };
  }

  /* ---------- 出手与推进 ---------- */
  function afterChange() {
    callSave();
    callRender();
    if (!MANUAL) pump();
  }
  function pump() {
    if (TIMER) { try { clearTimeout(TIMER); } catch (e) { } TIMER = null; }
    var H = H_();
    if (!H || !H.on || H.status !== "betting") return;
    var s = H.seats[H.turn];
    if (!s || s.isMe) return;
    var delay = H.fast ? 90 : 620;
    TIMER = setTimeout(function () {
      TIMER = null;
      step();
    }, delay);
  }
  function step() {
    var H = H_();
    if (!H || !H.on || H.status !== "betting") return { ok: false, err: "不在下注中" };
    var s = H.seats[H.turn];
    if (!s || s.isMe) return { ok: false, err: "轮到的是你" };
    var d = aiDecide(H, s);
    var r = doAction(H, H.turn, d.kind, d.amount);
    if (!r.ok) {
      r = doAction(H, H.turn, H.currentBet > s.bet ? "call" : "check");
      if (!r.ok) r = doAction(H, H.turn, "fold");
    }
    s.say = d.kind === "fold" ? "不跟了" : d.kind === "raise" ? "加注。" : d.kind === "allin" ? "全下。" : d.kind === "check" ? "过牌。" : "跟。";
    afterChange();
    return { ok: true, kind: d.kind };
  }

  /* ---------- 玩家可用的操作（带禁用原因） ---------- */
  function actionsFor(H) {
    if (!H || H.status !== "betting" || H.turn !== 0) return [];
    var me = H.seats[0];
    var toCall = Math.max(0, H.currentBet - me.bet);
    var maxTo = me.bet + me.stack;
    var minTo = H.currentBet + H.minRaise;
    var canRaise = maxTo >= minTo && me.stack > toCall;
    var out = [];
    out.push({ k: "fold", label: "弃牌", ok: true, why: "" });
    out.push({
      k: "check", label: "过牌", ok: toCall === 0,
      why: toCall === 0 ? "" : "已经有人下注到 " + fmt(H.currentBet) + "，不能过牌"
    });
    out.push({
      k: "call", label: toCall > 0 ? "跟注 " + fmt(Math.min(toCall, me.stack)) : "跟注", ok: toCall > 0 && me.stack > 0,
      why: toCall > 0 ? (me.stack > 0 ? "" : "没有筹码了") : "没人下注，跟注无从谈起"
    });
    out.push({
      k: "raise", label: H.currentBet > 0 ? "加注" : "下注", ok: canRaise,
      why: me.stack <= 0 ? "没有筹码了"
        : (me.stack <= toCall ? "你的筹码只够跟注或全押"
          : (maxTo < minTo ? "你的筹码不够最少加注（" + fmt(minTo) + "），只能全押" : ""))
    });
    out.push({
      k: "allin", label: "全押 " + fmt(me.stack), ok: me.stack > 0,
      why: me.stack > 0 ? "" : "没有筹码了"
    });
    return out;
  }

  function act(kind, amount) {
    var G = G_(), H = H_();
    if (!G || !H || !H.on) return { ok: false, err: "不在牌桌上" };
    if (kind === "fast") {
      H.fast = !H.fast;
      callSave(); callRender();
      if (!MANUAL) pump();
      return { ok: true, fast: H.fast };
    }
    if (kind === "leave") return close();
    if (kind === "rebuy") {
      var me0 = H.seats[0];
      if (me0.stack > 0) return { ok: false, err: "你还有筹码，不必换码" };
      if (H.status === "betting") return { ok: false, err: "这一手还没打完，等这局收完再补码" };
      if (H.cashMode) {
        if (cashOf(G) + 0.005 < H.buyIn) return { ok: false, err: "现金不够补码（需 " + fmt(H.buyIn) + "，手头只有 " + fmt(cashOf(G)) + "）。" };
        var rRb = cashOut(G, H.buyIn, "pokerRe|" + fin(G.seed, 0) + "|" + ay() + "|" + fin(G.month, 1) + "|" + H.handNo + "|" + (me0.rebuys + 1),
          "牌桌补码 " + fmt(H.buyIn));
        if (!rRb.ok) return { ok: false, err: rRb.err || "现金不够补码" };
        H.cashIn = fin(H.cashIn, 0) + H.buyIn;
      }
      me0.stack += H.buyIn; me0.rebuys++;
      ensureLog(G).push({
        n: H.handNo, y: ay(), m: fin(G.month, 1), venue: H.venue, type: "rebuy",
        buyIn: H.buyIn, pot: 0, net: 0, me: me0.stack, seats: H.seats.map(function (s) { return s.name; }),
        fam: H.seats.filter(function (s) { return s.fam; }).map(function (s) { return s.name; }),
        risk: "中", why: "补码", note: H.cashMode
          ? ("从现金又换了 " + fmt(H.buyIn) + " 的码；上桌共带入 " + fmt(H.cashIn) + "。")
          : ("牌桌上又换了 " + fmt(H.buyIn) + " 的码，欠着。")
      });
      pushLog(H.cashMode ? ("补码 " + fmt(H.buyIn) + "，现金户扣账。") : ("牌桌上又换了 " + fmt(H.buyIn) + " 的筹码，账先记着。"), "warn");
      H.result = null; H.status = "idle";
      startHand(H);
      afterChange();
      return { ok: true };
    }
    if (kind === "next") {
      if (H.status === "over") {
        if (H.result && H.result.type === "empty") return { ok: false, err: "桌上凑不齐人，先离桌吧" };
        if (H.seats[0].stack <= 0) return { ok: false, err: "你没有筹码了，先补码" };
        startHand(H);
        afterChange();
        return { ok: true };
      }
      return { ok: false, err: "这一局还没结束" };
    }
    if (H.status !== "betting") return { ok: false, err: "现在不是下注的时候" };
    if (H.turn !== 0) {
      var who = H.seats[H.turn];
      return { ok: false, err: "轮到" + (who ? who.name : "别人") + "行动" };
    }
    if (kind === "raise" && amount === undefined) {
      var el = root.document ? root.document.getElementById("pkRaise") : null;
      amount = el ? el.value : 0;
    }
    var r = doAction(H, 0, kind, amount);
    if (!r.ok) { tst(r.err); return r; }
    afterChange();
    return r;
  }
  function quick(kind) {
    var H = H_();
    if (!H || !H.on || H.status !== "betting" || H.turn !== 0) return { ok: false, err: "还轮不到你" };
    var me = H.seats[0];
    var pot = fin(H.pot, 0) + sumBets(H);
    var minTo = H.currentBet + H.minRaise;
    var maxTo = me.bet + me.stack;
    var v;
    if (kind === "min") v = minTo;
    else if (kind === "half") v = H.currentBet + Math.round(pot * 0.5);
    else if (kind === "pot") v = H.currentBet + pot;
    else v = maxTo;
    v = clamp(v, minTo, maxTo);
    if (kind === "allin" || v >= maxTo) return act("allin");
    if (v < minTo) return act("allin");
    return act("raise", v);
  }

  /* ---------- 对外状态（纯数据，探针与存档都看它） ---------- */
  function seatPublic(H, s) {
    var reveal = s.isMe || (H.status === "over" && !s.folded);
    return {
      i: H.seats.indexOf(s), id: s.id, name: s.name, isMe: !!s.isMe, tag: s.tag, fam: !!s.fam,
      style: s.style, stack: Math.round(s.stack), bet: Math.round(s.bet), total: Math.round(s.total),
      folded: !!s.folded, allIn: !!s.allIn, acted: !!s.acted,
      cards: s.cards.length ? (reveal ? s.cards.map(cardTxt) : ["??", "??"]) : [],
      last: s.last || "", say: s.say || "", mood: Math.round(s.mood || 0)
    };
  }
  function state() {
    var G = G_(), H = H_();
    if (!G || !H || !H.on) return { on: false };
    var me = H.seats[0];
    var toCall = Math.max(0, H.currentBet - me.bet);
    return {
      on: true, venue: H.venue, seatCount: H.seatCount, buyIn: H.buyIn, sb: H.sb, bb: H.bb,
      handNo: H.handNo, button: H.button, sbSeat: H.sbSeat, bbSeat: H.bbSeat,
      street: H.street, status: H.status,
      pot: Math.round(H.pot), bets: Math.round(sumBets(H)), currentBet: Math.round(H.currentBet),
      minRaise: Math.round(H.minRaise), minRaiseTo: Math.round(H.currentBet + H.minRaise),
      maxRaiseTo: Math.round(me.bet + me.stack), toCall: Math.round(toCall),
      turn: H.turn, isPlayerTurn: H.status === "betting" && H.turn === 0,
      handTotal: Math.round(H.handTotal), actCount: H.actCount || 0,
      board: H.board.map(cardTxt),
      boardHist: (H.boardHist || []).map(function (b) { return { street: b.street, n: b.board.length, board: b.board.map(cardTxt) }; }),
      seats: H.seats.map(function (s) { return seatPublic(H, s); }),
      actions: actionsFor(H),
      result: H.result, stat: H.stat, hist: H.hlog.slice(-40), fast: !!H.fast,
      pokerLog: ensureLog(G).length
    };
  }

  /* ---------- 界面 ---------- */
  var CSS_ID = "pk-style-v1";
  function ensureStyle() {
    var doc = root.document;
    if (!doc || !doc.head) return;
    if (doc.getElementById(CSS_ID)) return;
    var st = doc.createElement("style");
    st.id = CSS_ID;
    st.textContent = [
      ".pk-body{overflow-x:hidden}",
      ".pk-meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;font-size:12px;color:var(--ink-3);margin:2px 0 6px}",
      ".pk-meta b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}",
      ".pk-meta .pk-chip{display:inline-flex;gap:4px;align-items:baseline;padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:var(--paper-2)}",
      ".pk-stage{position:relative;margin:6px auto 2px;width:100%;max-width:520px;height:clamp(330px,82vw,440px)}",
      ".pk-felt{position:absolute;left:13%;right:13%;top:14%;bottom:14%;border-radius:50%/46%;background:radial-gradient(120% 90% at 50% 38%,#F6EDDA 0%,#EDE0C4 62%,#E2D0AC 100%);border:2px solid #D6C098;box-shadow:inset 0 0 0 7px rgba(201,116,58,.10),inset 0 10px 24px rgba(120,88,40,.08),0 6px 18px rgba(74,52,22,.10);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px}",
      ".pk-felt .pk-tag{font-size:10.5px;letter-spacing:.18em;color:#A9792B;opacity:.85}",
      ".pk-pot{font-size:12.5px;color:#7A5B2A;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".pk-pot b{font-size:16px;color:#8C4A1E;font-weight:700;margin-left:4px}",
      ".pk-board{display:flex;gap:4px;justify-content:center;min-height:46px;align-items:center}",
      ".pk-street{font-size:11.5px;color:#8A6A3A;text-align:center;line-height:1.35;max-width:96%}",
      ".pk-card{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:34px;height:47px;border-radius:5px;background:linear-gradient(#FFFFFF,#FBF6EA);border:1px solid #D8CBB2;box-shadow:0 1px 2px rgba(52,38,16,.16);font-family:var(--sans);line-height:1;color:#21262C;animation:pkDeal .26s ease both;flex:none}",
      ".pk-card b{font-size:14px;font-weight:700}",
      ".pk-card i{font-style:normal;font-size:13px;margin-top:1px}",
      ".pk-card.red{color:#B03A2E}",
      ".pk-card.back{background:repeating-linear-gradient(45deg,#B0583E,#B0583E 4px,#9C4630 4px,#9C4630 8px);border-color:#8E3A28}",
      ".pk-card.sm{width:22px;height:31px;border-radius:4px}",
      ".pk-card.sm b{font-size:10px}.pk-card.sm i{font-size:9px}",
      ".pk-card.lg{width:38px;height:53px}",
      ".pk-card.lg b{font-size:15px}.pk-card.lg i{font-size:14px}",
      "@keyframes pkDeal{from{opacity:0;transform:translateY(-7px) scale(.92)}to{opacity:1;transform:none}}",
      ".pk-seat{position:absolute;width:78px;text-align:center;z-index:2;transition:opacity .2s ease}",
      ".pk-seat.bc{left:50%;bottom:0;transform:translateX(-50%)}",
      ".pk-seat.tc{left:50%;top:0;transform:translateX(-50%)}",
      ".pk-seat.tl{left:0;top:3%}.pk-seat.tr{right:0;top:3%}",
      ".pk-seat.lh{left:0;top:15%}.pk-seat.rh{right:0;top:15%}",
      ".pk-seat.ll{left:0;top:63%}.pk-seat.rl{right:0;top:63%}",
      ".pk-seat.lm{left:0;top:40%}.pk-seat.rm{right:0;top:40%}",
      ".pk-face{width:40px;height:50px;margin:0 auto;border-radius:8px;overflow:hidden;background:#EFE6D4;border:1px solid #D9C9A8;display:flex;align-items:center;justify-content:center;position:relative}",
      ".pk-face .net-face{width:100%!important;height:100%!important;border:0;border-radius:0}",
      ".pk-face .net-face-img,.pk-face img{width:100%;height:100%;object-fit:cover;display:block}",
      ".pk-face svg{width:100%;height:100%;display:block}",
      ".pk-face .por{--pw:40px;margin:0}.pk-face .por-lbl{display:none}",
      ".pk-face .por-ph{width:100%!important;height:100%!important;border-radius:0;border:0}",
      ".pk-ini{font-size:17px;font-weight:700;color:#8C5A2E}",
      ".pk-who{font-size:11px;line-height:1.2;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".pk-who b{font-weight:600;color:var(--ink)}",
      ".pk-who i{font-style:normal;color:var(--ink-3);font-size:10px;margin-left:2px}",
      ".pk-stack{font-size:12px;font-weight:700;color:#7A4A18;font-variant-numeric:tabular-nums;margin-top:1px}",
      ".pk-bet{display:inline-flex;gap:4px;align-items:center;margin-top:2px;font-size:10.5px;color:#8C4A1E;background:rgba(201,116,58,.12);border:1px solid rgba(201,116,58,.35);border-radius:999px;padding:1px 6px;font-variant-numeric:tabular-nums;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:pkIn .18s ease both}",
      ".pk-bet:empty{display:none}",
      ".pk-flags{display:flex;gap:3px;justify-content:center;margin-top:2px;min-height:12px}",
      ".pk-btn{font-style:normal;font-size:9px;line-height:1;padding:2px 4px;border-radius:4px;border:1px solid var(--line-2);color:var(--ink-2);background:var(--paper)}",
      ".pk-btn.d{background:#F1E6CE;border-color:#C9A96E;color:#7A5B1E}",
      ".pk-btn.sb{background:#E8EEF6;border-color:#A9BCD4;color:#3E5B78}",
      ".pk-btn.bb{background:#EFE7F4;border-color:#BBA7CC;color:#5D4570}",
      ".pk-cards{display:flex;gap:3px;justify-content:center;margin-bottom:2px;min-height:0}",
      ".pk-seat.me .pk-cards{margin-bottom:3px}",
      ".pk-balloon{position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:10px;background:var(--paper);border:1px solid var(--line-2);border-radius:6px;padding:1px 6px;color:var(--ink-2);white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,.08);animation:pkIn .2s ease both}",
      "@keyframes pkIn{from{opacity:0;transform:translate(-50%,4px)}to{opacity:1;transform:translate(-50%,0)}}",
      ".pk-seat.turn .pk-face{outline:2px solid #C9743A;outline-offset:2px}",
      ".pk-seat.turn .pk-who b{color:#A9541F}",
      ".pk-seat.folded{opacity:.55}",
      ".pk-seat.folded .pk-face{filter:grayscale(.5)}",
      ".pk-seat.allin .pk-stack{color:#B03A2E}",
      ".pk-win .pk-face{outline:2px solid #A9792B;outline-offset:2px;box-shadow:0 0 0 4px rgba(169,121,43,.16)}",
      ".pk-act{border:1px solid var(--line);background:var(--paper-2);border-radius:var(--r);padding:10px 12px;margin-top:10px}",
      ".pk-ctx{font-size:12.5px;color:var(--ink-2);display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline}",
      ".pk-ctx b{color:var(--ink);font-variant-numeric:tabular-nums}",
      ".pk-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
      ".pk-a{appearance:none;border:1px solid var(--line-2);background:var(--paper);color:var(--ink);font-size:12.5px;padding:7px 13px;border-radius:8px;cursor:pointer;transition:background .15s ease,transform .12s ease;font-family:var(--sans)}",
      ".pk-a:hover:not(:disabled){background:var(--paper-3)}",
      ".pk-a:active:not(:disabled){transform:translateY(1px)}",
      ".pk-a:disabled{opacity:.45;cursor:not-allowed}",
      ".pk-a.seal{background:#C9743A;border-color:#B2602C;color:#FFF8EE}",
      ".pk-a.seal:hover:not(:disabled){background:#B96229}",
      ".pk-raise{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}",
      ".pk-raise label{font-size:12px;color:var(--ink-3)}",
      ".pk-raise input{width:104px;padding:6px 9px;border:1px solid var(--line);border-radius:8px;background:var(--paper);font-size:13px;font-family:var(--sans);font-variant-numeric:tabular-nums;color:var(--ink)}",
      ".pk-q{border:1px dashed var(--line-2);background:transparent;color:var(--ink-2);font-size:11.5px;padding:5px 9px;border-radius:999px;cursor:pointer}",
      ".pk-q:hover{background:var(--paper-3)}",
      ".pk-why{margin-top:6px;font-size:11.5px;color:var(--ink-3);line-height:1.5}",
      ".pk-panel{border:1px solid var(--line);border-radius:var(--r);background:var(--paper-2);padding:10px 12px;margin-top:10px}",
      ".pk-ph{font-size:12.5px;font-weight:600;color:var(--ink);display:flex;justify-content:space-between;align-items:baseline}",
      ".pk-ph span{font-size:11px;color:var(--ink-3);font-weight:400}",
      ".pk-log{max-height:150px;overflow-y:auto;margin-top:6px;font-size:12px;line-height:1.55;color:var(--ink-2)}",
      ".pk-log div{padding:2px 0;border-bottom:1px dashed var(--line);word-break:break-word}",
      ".pk-log div:last-child{border-bottom:0}",
      ".pk-log i{font-style:normal;color:#A9792B;margin-right:4px;font-size:10.5px}",
      ".pk-res .pk-prow{display:flex;gap:8px;justify-content:space-between;align-items:baseline;font-size:12.5px;padding:4px 0;border-bottom:1px dashed var(--line)}",
      ".pk-res .pk-prow:last-child{border-bottom:0}",
      ".pk-res .pos{color:var(--pine);font-weight:600}.pk-res .neg{color:var(--seal);font-weight:600}",
      ".pk-res .pk-hand{font-size:11.5px;color:var(--ink-3)}",
      ".pk-res .pk-best{font-size:11px;color:var(--ink-3);font-variant-numeric:tabular-nums;word-break:break-all}",
      ".pk-res .pk-talk{margin:6px 0;padding:6px 8px;font-size:12px;line-height:1.5;color:var(--ink-2);background:var(--paper-2);border-left:2px solid var(--gold);border-radius:0 4px 4px 0}",
      ".pk-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;margin-top:6px}",
      ".pk-stat{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:6px 8px}",
      ".pk-stat i{display:block;font-style:normal;font-size:10.5px;color:var(--ink-3)}",
      ".pk-stat b{display:block;font-size:14px;color:var(--ink);font-variant-numeric:tabular-nums;margin-top:1px}",
      ".pk-empty{font-size:12.5px;color:var(--ink-3);padding:10px 0;line-height:1.6}",
      ".pk-setup{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}",
      ".pk-fast .pk-card,.pk-fast .pk-balloon{animation-duration:.01s}",
      ".pk-fast *{transition-duration:.05s!important}",
      "@media(max-width:420px){.pk-stage{height:330px}.pk-seat{width:66px}.pk-face{width:34px;height:44px}.pk-card{width:28px;height:39px}.pk-card b{font-size:12px}.pk-card i{font-size:11px}.pk-card.lg{width:32px;height:45px}.pk-card.lg b{font-size:13px}.pk-card.sm{width:19px;height:27px}.pk-card.sm b{font-size:9px}.pk-who{font-size:10px}.pk-stack{font-size:11px}.pk-a{padding:6px 10px;font-size:12px}.pk-raise input{width:84px}}"
    ].join("\n");
    doc.head.appendChild(st);
  }

  function faceHtml(s) {
    if (s.isMe) {
      try {
        if (typeof root.officialPortraitHtml === "function") {
          return '<div class="pk-face">' + root.officialPortraitHtml(fin(root.G && root.G.rank, 0), { raw: true, label: false, w: 40 }) + "</div>";
        }
      } catch (e) { }
      return '<div class="pk-face"><span class="pk-ini">' + E(s.name.charAt(0)) + "</span></div>";
    }
    try {
      var npc = (typeof root.findNpc === "function") ? root.findNpc(s.id) : null;
      if (npc && typeof root.npcFaceHtml === "function") return '<div class="pk-face">' + root.npcFaceHtml(npc) + "</div>";
    } catch (e2) { }
    return '<div class="pk-face"><span class="pk-ini">' + E(String(s.name || "?").charAt(0)) + "</span></div>";
  }
  var POS = {
    2: ["bc", "tc"],
    3: ["bc", "tl", "tr"],
    4: ["bc", "lm", "tc", "rm"],
    5: ["bc", "ll", "lh", "rh", "rl"],
    6: ["bc", "ll", "lh", "tc", "rh", "rl"]
  };
  function holesHtml(H, s) {
    if (s.isMe) {
      return '<div class="pk-cards">' + s.cards.map(function (c) { return cardHtml(c, "lg"); }).join("") + "</div>";
    }
    var reveal = H.status === "over" && !s.folded;
    var cls = H.seatCount >= 5 ? "sm" : "sm";
    return '<div class="pk-cards">' + s.cards.map(function (c) {
      return reveal ? cardHtml(c, cls) : backHtml(cls);
    }).join("") + "</div>";
  }
  function seatHtml(H, s, idx) {
    var cls = POS[H.seatCount] || POS[6];
    var pos = cls[idx] || "tc";
    var flags = "";
    if (idx === H.button) flags += '<i class="pk-btn d">D</i>';
    if (idx === H.sbSeat && H.status !== "over") flags += '<i class="pk-btn sb">SB</i>';
    if (idx === H.bbSeat && H.status !== "over") flags += '<i class="pk-btn bb">BB</i>';
    var win = H.status === "over" && H.result && H.result.pots && H.result.pots.some(function (p) {
      return (p.ids || []).indexOf(idx) >= 0;
    });
    var on = H.status === "betting" && H.turn === idx;
    return '<div class="pk-seat ' + pos + (s.isMe ? " me" : "") + (s.folded ? " folded" : "") + (s.allIn ? " allin" : "") + (on ? " turn" : "") + (win ? " pk-win" : "") + '">'
      + (s.say && H.status === "betting"
        ? '<div class="pk-balloon">' + E(s.say) + "</div>"
        : (on ? '<div class="pk-balloon">…</div>' : ""))
      + holesHtml(H, s)
      + faceHtml(s)
      + '<div class="pk-who"><b>' + E(s.isMe ? "你" : s.name) + "</b>" + (s.isMe ? "" : '<i>' + E(s.tag) + "</i>") + "</div>"
      + '<div class="pk-stack">' + (s.allIn ? "全押 · " : "") + fmt(s.stack) + "</div>"
      + (s.bet > 0 ? '<div class="pk-bet">下注 ' + fmt(s.bet) + "</div>" : '<div class="pk-bet"></div>')
      + '<div class="pk-flags">' + flags + "</div>"
      + "</div>";
  }
  function metaHtml(H) {
    var me = H.seats[0];
    return '<div class="pk-meta">'
      + '<span class="pk-chip">场地 <b>' + E(H.venue) + "</b></span>"
      + '<span class="pk-chip">盲注 <b>' + fmt(H.sb) + "/" + fmt(H.bb) + "</b></span>"
      + '<span class="pk-chip">买入 <b>' + fmt(H.buyIn) + "</b></span>"
      + '<span class="pk-chip">第 <b>' + H.handNo + "</b> 局</span>"
      + '<span class="pk-chip">你的筹码 <b>' + fmt(me.stack) + "</b></span>"
      + '<button class="pk-q" onclick="HX.poker.act(\'fast\')">' + (H.fast ? "动画：快" : "动画：常速") + "</button>"
      + "</div>";
  }
  function stageHtml(H) {
    var me = H.seats[0];
    var seats = H.seats.map(function (s, i) { return seatHtml(H, s, i); }).join("");
    var hint;
    if (H.status === "over") hint = "本局结束 · 底池 " + fmt(H.result ? H.result.potTotal : 0);
    else if (H.turn === 0) hint = "轮到你行动";
    else {
      var s = H.seats[H.turn];
      hint = s ? "轮到" + s.name + "思考…" : "发牌中…";
    }
    return '<div class="pk-stage' + (H.fast ? " pk-fast" : "") + '">'
      + '<div class="pk-felt">'
      + '<div class="pk-tag">无限注德州</div>'
      + '<div class="pk-pot">底池<b>' + fmt(H.pot) + "</b>" + (sumBets(H) > 0 ? '<span style="font-size:11px;color:#9A7A46">（台面 ' + fmt(sumBets(H)) + "）</span>" : "") + "</div>"
      + '<div class="pk-board">' + (H.board.length ? H.board.map(function (c) { return cardHtml(c); }).join("") : '<span class="pk-empty" style="padding:0">公共牌未发</span>') + "</div>"
      + '<div class="pk-street">' + E(STREET_N[H.street] || "") + " · " + E(hint) + "<br>"
      + (H.street === "pre"
        ? "你的底牌 " + me.cards.map(cardTxt).join(" ") + " · 需跟 " + fmt(Math.max(0, H.currentBet - me.bet))
        : "当前注 " + fmt(H.currentBet) + " · 你在池里 " + fmt(me.bet)) + "</div>"
      + "</div>" + seats + "</div>";
  }
  function actBarHtml(H) {
    var me = H.seats[0];
    if (H.status === "over") {
      var empty = !H.result || H.result.type === "empty";
      return '<div class="pk-act"><div class="pk-ctx"><b>' + (empty ? "这一桌凑不齐人了" : "这一局结束了") + "</b>"
        + '<span>你剩 ' + fmt(me.stack) + "</span></div>"
        + '<div class="pk-btns">'
        + '<button class="pk-a seal" onclick="HX.poker.act(\'next\')"' + (me.stack <= 0 || empty ? " disabled" : "") + ">下一局</button>"
        + (me.stack <= 0 ? '<button class="pk-a" onclick="HX.poker.act(\'rebuy\')">补码 ' + fmt(H.buyIn) + "</button>" : "")
        + '<button class="pk-a" onclick="HX.poker.close()">离桌</button>'
        + "</div>"
        + (empty ? '<div class="pk-why">桌上没有第二个能下场的人了。离桌吧，换张桌子再来。</div>'
          : me.stack <= 0 ? '<div class="pk-why">你的筹码输完了。补码会在牌局台账里记一笔欠账。</div>' : "")
        + "</div>";
    }
    if (H.turn !== 0) {
      var s = H.seats[H.turn];
      return '<div class="pk-act"><div class="pk-ctx"><b>' + E(s ? s.name : "牌桌") + "</b>正在想这一手…"
        + '<span>底池 ' + fmt(H.pot + sumBets(H)) + "</span>"
        + '<span>你剩 ' + fmt(me.stack) + "</span></div>"
        + '<div class="pk-btns"><button class="pk-a" onclick="HX.poker.close()">离桌</button></div>'
        + '<div class="pk-why">' + (me.folded
          ? "你已经弃牌，这一手不关你的事了；等这局收完才能再来。"
          : "轮到你时会给出可用的操作与准确金额。") + "</div></div>";
    }
    var acts = actionsFor(H);
    var toCall = Math.max(0, H.currentBet - me.bet);
    var btn = acts.map(function (a) {
      var seal = a.k === "raise" || a.k === "call" ? " seal" : "";
      return '<button class="pk-a' + (a.ok ? seal : "") + '"' + (a.ok ? "" : ' disabled aria-disabled="true" title="' + E(a.why) + '"')
        + ' onclick="HX.poker.act(\'' + a.k + '\')">' + E(a.label) + "</button>";
    }).join("");
    var minTo = H.currentBet + H.minRaise;
    var maxTo = me.bet + me.stack;
    var def = Math.min(maxTo, Math.max(minTo, minTo));
    var raiseOk = acts.filter(function (a) { return a.k === "raise"; })[0];
    var why = acts.filter(function (a) { return !a.ok && a.why; }).map(function (a) {
      return a.label.replace(/\s*\d.*$/, "") + "：" + a.why;
    }).join("；");
    return '<div class="pk-act">'
      + '<div class="pk-ctx"><span>需跟注 <b>' + fmt(toCall) + "</b></span>"
      + '<span>底池 <b>' + fmt(H.pot + sumBets(H)) + "</b></span>"
      + '<span>你剩 <b>' + fmt(me.stack) + "</b></span>"
      + '<span>看牌 ' + E(me.cards.map(cardTxt).join(" ")) + "</span></div>"
      + '<div class="pk-btns">' + btn + "</div>"
      + '<div class="pk-raise"><label>加注到</label>'
      + '<input id="pkRaise" type="number" min="' + minTo + '" max="' + maxTo + '" step="' + H.bb + '" value="' + def + '"' + (raiseOk && raiseOk.ok ? "" : " disabled") + ">"
      + '<button class="pk-q" onclick="HX.poker.quick(\'min\')">最少</button>'
      + '<button class="pk-q" onclick="HX.poker.quick(\'half\')">半池</button>'
      + '<button class="pk-q" onclick="HX.poker.quick(\'pot\')">满池</button>'
      + '<button class="pk-q" onclick="HX.poker.quick(\'allin\')">全押</button></div>'
      + (why ? '<div class="pk-why">' + E(why) + "</div>" : "")
      + "</div>";
  }
  function resultHtml(H) {
    if (H.status !== "over" || !H.result) return "";
    var r = H.result;
    if (r.type === "empty") return "";
    var rows = (r.seats || []).map(function (s) {
      var hand = r.hands && r.hands[s.id] ? r.hands[s.id] : null;
      return '<div class="pk-prow"><div><b>' + E(s.isMe ? "你" : s.name) + "</b>"
        + (hand ? ' <span class="pk-hand">' + E(hand.hand) + " · " + E(hand.cards.join(" ")) + "</span>" : "")
        + (hand ? '<div class="pk-best">最佳五张 ' + E(hand.best) + "</div>" : "")
        + "</div>"
        + '<span class="' + (s.net > 0 ? "pos" : s.net < 0 ? "neg" : "") + '">'
        + (s.net > 0 ? "+" : "") + fmt(s.net) + "</span></div>";
    }).join("");
    var pots = (r.pots || []).map(function (p) {
      return '<div class="pk-prow"><span class="pk-hand">底池 ' + fmt(p.amt) + " · " + E((p.winners || []).join("、")) + (p.handName ? " · " + E(p.handName) : "") + "</span></div>";
    }).join("");
    return '<div class="pk-panel pk-res"><div class="pk-ph">本局结算 <span>' + (r.type === "showdown" ? "摊牌" : "弃牌收池") + "</span></div>"
      + pots + (r.talk ? '<div class="pk-talk">' + E(r.talk) + "</div>" : "") + rows + "</div>";
  }
  function logHtml(H) {
    var rows = H.hlog.slice(-90).map(function (x) {
      return "<div><i>" + E(STREET_N[x.st] || "") + "</i>" + E(x.t) + "</div>";
    }).join("");
    return '<div class="pk-panel"><div class="pk-ph">牌局记录 <span>' + H.hlog.length + " 条 · 最近 " + Math.min(90, H.hlog.length) + "</span></div>"
      + '<div class="pk-log">' + (rows || '<div class="pk-empty" style="padding:0">还没有行动。</div>') + "</div></div>";
  }
  function statHtml(H) {
    var s = H.stat;
    var cells = [
      ["参与手数", s.hands], ["赢得底池", s.won], ["弃牌", s.fold], ["加注", s.raise],
      ["全押", s.allin], ["总投入", fmt(s.invested)], ["总赢得", fmt(s.got)], ["净输赢", (s.net > 0 ? "+" : "") + fmt(s.net)]
    ];
    return '<details class="pk-panel"><summary style="font-size:12.5px;font-weight:600;cursor:pointer">我的牌局表现</summary>'
      + '<div class="pk-stats">' + cells.map(function (c) {
        return '<div class="pk-stat"><i>' + c[0] + "</i><b>" + c[1] + "</b></div>";
      }).join("") + "</div></details>";
  }
  function setupHtml() {
    var G = G_();
    var bi = 1000;
    var cash = cashOf(G);
    return '<div class="screen"><div class="screen-in">'
      + screenHead("德州扑克", "还没有坐上牌桌 · 手头现金 " + fmt(cash), '<button class="icon-btn" onclick="HX.poker.close()">返回</button>')
      + '<div class="screen-body pk-body">'
      + '<div class="pk-panel"><div class="pk-ph">选一张桌子</div>'
      + '<div class="pk-empty">买入决定盲注：100 个盲注为一手买入。牌桌规格按人在的场面来，茶馆里两张椅子，会所里能坐满一桌。买入从你的现金户里扣；离桌时剩下的筹码退回去，输了的找不回来。</div>'
      + '<div class="pk-setup">'
      + '<button class="pk-a seal" onclick="HX.poker.open(3,' + bi + ',{cash:1})">三人桌 · 买入 ' + fmt(bi) + "</button>"
      + '<button class="pk-a" onclick="HX.poker.open(4,' + bi + ',{cash:1})">四人桌 · 买入 ' + fmt(bi) + "</button>"
      + '<button class="pk-a" onclick="HX.poker.open(6,' + (bi * 2) + ',{cash:1})">六人桌 · 买入 ' + fmt(bi * 2) + "</button>"
      + "</div></div>"
      + '<div class="pk-panel"><div class="pk-ph">牌桌规矩</div><div class="pk-empty">'
      + "无限注：最少加注额为大盲注，此后每次加注不得小于上一次的加注差额；码不够时可以全押，不足额的全押照样建边池。"
      + "<br>弃牌按规矩不能亮牌；只剩一人时直接收池。每一局结束都会记进牌局台账，输赢与欠账也会写成风闻。"
      + "</div></div></div></div></div>";
  }
  function screenHead(title, sub, right) {
    return '<div class="screen-top"><div><div class="st-t">' + E(title) + "</div>"
      + (sub ? '<div class="st-s">' + E(sub) + "</div>" : "") + '</div><span class="spacer"></span>'
      + (right || "") + "</div>";
  }
  function screenHtml() {
    var G = G_(), H = H_();
    if (!G) return "";
    ensureStyle();
    if (!H || !H.on) return setupHtml();
    var me = H.seats[0];
    var sub = ay() + "年" + fin(G.month, 1) + "月 · " + H.venue + " · 盲注 " + fmt(H.sb) + "/" + fmt(H.bb)
      + " · 你剩 " + fmt(me.stack);
    var head = screenHead("牌桌", sub, '<button class="icon-btn" onclick="HX.poker.close()">离桌</button>');
    if (!MANUAL) pump();
    return '<div class="screen"><div class="screen-in">' + head
      + '<div class="screen-body pk-body">'
      + metaHtml(H)
      + stageHtml(H)
      + actBarHtml(H)
      + resultHtml(H)
      + logHtml(H)
      + statHtml(H)
      + "</div></div></div>";
  }

  /* ---------- 探针/自测钩子（下划线开头，界面不调用） ---------- */
  function force(cfg) {
    var G = G_(), H = H_();
    if (!H) {
      var o = open(cfg && cfg.seatCount || 3, cfg && cfg.buyIn || 1000);
      if (!o.ok) return null;
      H = H_();
    }
    cfg = cfg || {};
    var seats = cfg.seats || null;
    if (seats) {
      H.seats = seats.map(function (o, i) {
        return freshSeat({
          id: o.id || (i === 0 ? "pc" : "pkf" + i), name: o.name || (i === 0 ? pcName() : "牌友" + i),
          isMe: i === 0, tag: o.tag || (i === 0 ? roleTitle() : "牌友"), fam: !!o.fam,
          style: o.style || "计算", stack: fin(o.stack, H.buyIn)
        });
      });
      H.seatCount = H.seats.length;
    }
    var used = [];
    H.seats.forEach(function (s, i) {
      var o = seats ? seats[i] : null;
      s.bet = Math.max(0, Math.round(fin(o && o.bet, 0)));
      s.total = Math.max(s.bet, Math.round(fin(o && o.total, s.bet)));
      s.folded = !!(o && o.folded);
      s.allIn = !!(o && o.allIn);
      s.acted = !!(o && o.acted);
      s.cards = parseCards(o && o.cards);
      s.h0 = s.stack + s.total;
      s.cards.forEach(function (c) { if (used.indexOf(c) < 0) used.push(c); });
    });
    H.board = parseCards(cfg.board);
    H.board.forEach(function (c) { if (used.indexOf(c) < 0) used.push(c); });
    H.street = cfg.street || (H.board.length >= 5 ? "river" : H.board.length === 4 ? "turn" : H.board.length === 3 ? "flop" : "pre");
    H.status = cfg.status || "betting";
    H.pot = Math.max(0, Math.round(fin(cfg.pot, 0)));
    H.currentBet = Math.max(0, Math.round(fin(cfg.currentBet, 0)));
    H.minRaise = Math.max(1, Math.round(fin(cfg.minRaise, H.bb)));
    H.button = Math.round(fin(cfg.button, H.button < 0 ? 0 : H.button));
    if (H.button < 0 || H.button >= H.seatCount) H.button = 0;
    H.turn = Math.round(fin(cfg.turn, 0));
    H.actCount = 0;
    H.hlog = [];
    H.boardHist = [{ street: H.street, board: H.board.slice() }];
    H.result = null;
    H.handTotal = 0;
    H.seats.forEach(function (s) { H.handTotal += s.stack + s.bet; });
    H.handTotal += H.pot;
    H.deck = shuffle(freshDeck().filter(function (c) { return used.indexOf(c) < 0; }), mkRng("force|" + H.handNo));
    H.sbSeat = cfg.sbSeat !== undefined ? cfg.sbSeat : (H.seatCount === 2 ? H.button : (H.button + 1) % H.seatCount);
    H.bbSeat = cfg.bbSeat !== undefined ? cfg.bbSeat : (H.sbSeat + 1) % H.seatCount;
    /* 补足底牌（只给没写牌的人补，绝不动已有牌） */
    H.seats.forEach(function (s) {
      while (s.cards.length < 2 && H.deck.length) s.cards.push(H.deck.pop());
    });
    afterChange();
    return state();
  }
  function toShowdown() {
    var H = H_();
    if (!H) return { on: false };
    if (H.status === "betting") {
      collect(H);
      runout(H);
    }
    afterChange();
    return state();
  }
  function rebuyApi(amt) {
    var G = G_(), H = H_();
    if (!G || !H) return { ok: false, err: "不在牌桌上" };
    var add = Math.round(fin(amt, H.buyIn));
    if (H.cashMode) {
      if (cashOf(G) + 0.005 < add) return { ok: false, err: "现金不够补码（需 " + fmt(add) + "）。" };
      var rRb2 = cashOut(G, add, "pokerRe|" + fin(G.seed, 0) + "|" + ay() + "|" + fin(G.month, 1) + "|" + H.handNo + "|" + (H.seats[0].rebuys + 1),
        "牌桌补码 " + fmt(add));
      if (!rRb2.ok) return { ok: false, err: rRb2.err || "现金不够补码" };
      H.cashIn = fin(H.cashIn, 0) + add;
    }
    H.seats[0].stack += add;
    ensureLog(G).push({
      n: H.handNo, y: ay(), m: fin(G.month, 1), venue: H.venue, type: "rebuy",
      buyIn: H.buyIn, pot: 0, net: 0, me: H.seats[0].stack, seats: H.seats.map(function (s) { return s.name; }),
      fam: [], risk: "中", why: "补码", note: H.cashMode
        ? ("从现金又换了 " + fmt(add) + " 的码；上桌共带入 " + fmt(H.cashIn) + "。")
        : ("牌桌上又换了 " + fmt(add) + " 的码，欠着。")
    });
    pushLog(H.cashMode ? ("补码 " + fmt(add) + "，现金户扣账。") : ("牌桌上又换了 " + fmt(add) + " 的筹码，账先记着。"), "warn");
    afterChange();
    return { ok: true };
  }
  function aiProbe(style, seed, ctx) {
    ctx = ctx || {};
    var cards = parseCards(ctx.hole || ["8s", "7s"]);
    var board = parseCards(ctx.board || ["Ah", "Kd", "2c"]);
    var H = {
      handNo: 7, street: board.length === 3 ? "flop" : "pre", board: board, deck: [],
      buyIn: 1000, sb: 5, bb: 10, pot: fin(ctx.pot, 300), currentBet: fin(ctx.currentBet, 100),
      minRaise: fin(ctx.minRaise, 100), actCount: 0,
      seats: [
        { id: "probe", style: style, stack: fin(ctx.stack, 900), bet: fin(ctx.bet, 0), total: 0, cards: cards, folded: false, allIn: false, mood: fin(ctx.mood, 0) },
        { id: "o1", style: "计算", stack: 900, bet: 0, total: 0, cards: [], folded: false, allIn: false, mood: 0 },
        { id: "o2", style: "计算", stack: 900, bet: 0, total: 0, cards: [], folded: false, allIn: false, mood: 0 }
      ]
    };
    H.deck = freshDeck().filter(function (c) { return cards.indexOf(c) < 0 && board.indexOf(c) < 0; });
    return aiDecide(H, H.seats[0], mkRng("aiprobe|" + seed));
  }

  HX.poker = {
    open: open, close: close, act: act, quick: quick, state: state,
    screenHtml: screenHtml, navHint: function () {
      var H = H_();
      if (!H || !H.on) return "上桌 · 看牌 · 自己下注";
      return "第 " + H.handNo + " 局 · 你剩 " + fmt(H.seats[0].stack) + " · 底池 " + fmt(H.pot);
    },
    _step: step,
    _manual: function (v) { MANUAL = !!v; if (MANUAL && TIMER) { try { clearTimeout(TIMER); } catch (e) { } TIMER = null; } },
    _eval: function (cards) {
      var cs = (cards || []).map(function (c) { return typeof c === "number" ? c : parseCard(c); }).filter(function (c) { return c >= 0; });
      var ev = evalBest(cs);
      return { cat: ev.cat, hand: ev.name, score: ev.score, best: ev.best.map(cardTxt) };
    },
    _pots: function (contribs, foldedFlags) {
      var seats = (contribs || []).map(function (v, i) {
        return { total: fin(v, 0), folded: !!(foldedFlags && foldedFlags[i]) };
      });
      return buildPots(seats).map(function (p) { return { amt: p.amt, elig: p.elig }; });
    },
    _ai: aiProbe,
    _force: force,
    _toShowdown: toShowdown,
    _rebuy: rebuyApi,
    _cards: function (s) { return parseCards(s); },
    _styleOf: styleOf
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));