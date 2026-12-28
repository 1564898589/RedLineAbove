// probe-p3-emotion.mjs —— 0.93.168 第二阶段 P3：真实情绪变化（脸色延续、逐句记账、冷热分明、低落收场）
let bad = 0, pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
  else { bad++; console.log("FAIL " + name + (extra !== undefined ? "  :: " + JSON.stringify(extra) : "")); }
}

export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');return true;})()");
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.talk && HX.talk.start");

  // E-1 坐下就记一笔：mhist 长度 1、等于 mood；此时界面还没有趋势句
  const A = await page.eval(`(function(){
    try {
      var n = G.world.npcs.filter(function(x){ return x && x.alive !== false && x.id !== PC_ID && !x.close; })[0];
      var rel = getRel(n.id); rel.like = 30; rel.trust = 50; rel.known = 60;
      G.energy = 95; G.screen = "visit";
      var st = HX.talk.start(G, n.id, { via: "visit" });
      var S = G.talk, html = HX.talk.screenHtml();
      return { ok: st.ok, mhArr: Array.isArray(S.mhist), mhLen: S.mhist && S.mhist.length, mh0: S.mhist && S.mhist[0], mood: S.mood,
        trendEarly: html.indexOf("比坐下时") >= 0 || html.indexOf("与坐下时一样") >= 0, hasMood: html.indexOf("他此刻") >= 0 };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-1 坐下即记脸色：mhist 为长度 1 的数组且等于当前 mood，界面此刻无趋势句",
    !A.err && A.ok && A.mhArr && A.mhLen === 1 && A.mh0 === A.mood && !A.trendEarly && A.hasMood, A);

  // E-2 逐句记账：每说一句 mhist 增一、末项等于当前 mood；九轮后脸色确有升降
  const B = await page.eval(`(function(){
    try {
      var S = G.talk;
      var topics = ["soothe", "bond", "persuade", "help", "support", "stance", "intel", "chat", "life"];
      var miss = [], vals = [], nOk = 0;
      for (var i = 0; i < topics.length; i++) {
        G.energy = 95;
        var r = HX.talk.say(topics[i], i % 2 ? "soft" : "blunt");
        if (!r || !r.ok) { miss.push(topics[i] + ":" + (r && r.err)); continue; }
        nOk++;
        vals.push(S.mood);
        if (S.mhist.length !== i + 2 - miss.length) miss.push("len@" + topics[i] + "=" + S.mhist.length);
        if (S.mhist[S.mhist.length - 1] !== Math.round(S.mood)) miss.push("tail@" + topics[i]);
      }
      var uniq = {}; vals.forEach(function (v) { uniq[v] = 1; });
      return { nOk: nOk, miss: miss, uniq: Object.keys(uniq).length, mhLen: S.mhist.length, vals: vals };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-2 逐句记账：每轮 mhist 增一且末项等于 mood，九轮后脸色非恒定",
    !B.err && B.nOk >= 8 && B.miss.length === 0 && B.mhLen === B.nOk + 1 && B.uniq >= 2, B.err ? B : { nOk: B.nOk, mhLen: B.mhLen, uniq: B.uniq, miss: B.miss, vals: B.vals });

  // E-3 界面趋势句出现且与首尾差一致
  const C = await page.eval(`(function(){
    try {
      var S = G.talk, html = HX.talk.screenHtml();
      var d = Math.round(S.mood - S.mhist[0]);
      var want = d > 0 ? ("比坐下时高 " + d) : (d < 0 ? ("比坐下时低 " + (-d)) : "与坐下时一样");
      return { d: d, want: want, has: html.indexOf(want) >= 0, hasAny: /比坐下时|与坐下时一样/.test(html) };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-3 谈话屏趋势句与首尾脸色差一致", !C.err && C.hasAny && C.has, C);

  // E-4 脸色延续：散场记下 n.tm；同月再坐下按六成沿用，隔一年不再沿用
  const D = await page.eval(`(function(){
    try {
      var S = G.talk, n = findNpc(S.id), rel = getRel(n.id);
      S.mood = 82;
      HX.talk.end();
      var tm = n.tm || {};
      var baseMood = HX.persona.moodOf(G, n);
      var expSame = Math.round(Math.max(5, Math.min(95, baseMood * 0.4 + 82 * 0.6)));
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var same = G.talk.mood;
      HX.talk.end();
      var ym0 = n.tm.ym;
      n.tm.ym = ym0 - 12;
      var base2 = HX.persona.moodOf(G, n);
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var stale = G.talk.mood;
      HX.talk.end();
      n.tm = { m: 82, ym: ym0 };
      return { tmM: tm.m, tmYm: tm.ym, baseMood: baseMood, expSame: expSame, same: same, base2: base2, stale: stale,
        staleEq: stale === base2, diff: Math.abs(same - stale) };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-4 脸色延续：散场记 n.tm.m=82，同月再坐按 0.4 基准 + 0.6 上次，隔 12 个月回到基准",
    !D.err && D.tmM === 82 && D.tmYm > 0 && D.same === D.expSame && D.staleEq && D.diff >= 3, D);

  // E-5 冷热分明：交恶时话是冷的、脸色低；交好时话不同、脸色高；moodOf 随好感/信任单调
  const E = await page.eval(`(function(){
    try {
      var n = G.world.npcs.filter(function(x){ return x && x.alive !== false && x.id !== PC_ID && !x.close; })[0];
      var rel = getRel(n.id), sv = { like: rel.like, trust: rel.trust, known: rel.known };
      var out = {};
      rel.like = -40; rel.trust = 10; rel.known = 30;
      n.tm = null;
      out.mLow = HX.persona.moodOf(G, n);
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var cold = HX.talk.say("chat", "soft");
      out.coldLine = cold.line; out.coldCold = /有事说事|话说完就走|还有什么说|别绕了|还有脸来|有话请讲|按程序谈|坐下吧/.test(cold.line || "");
      out.coldMood = G.talk.mood;
      HX.talk.end();
      rel.like = 70; rel.trust = 80; rel.known = 60;
      n.tm = null;
      out.mHigh = HX.persona.moodOf(G, n);
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var warm = HX.talk.say("chat", "soft");
      out.warmLine = warm.line; out.warmMood = G.talk.mood;
      HX.talk.end();
      out.diff = cold.line !== warm.line;
      rel.like = sv.like; rel.trust = sv.trust; rel.known = sv.known;
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-5 冷热分明：交恶冷句且脸色低、交好话不同且脸色高，moodOf 随好感与信任上升",
    !E.err && E.coldCold && E.diff && E.mHigh > E.mLow + 30 && E.warmMood > E.coldMood + 20, E);

  // E-6 情绪低落会收场：脸色跌到低谷，下一句后他看表收话
  const F = await page.eval(`(function(){
    try {
      var n = G.world.npcs.filter(function(x){ return x && x.alive !== false && x.id !== PC_ID && !x.close; })[0];
      var rel = getRel(n.id), sv = { like: rel.like, trust: rel.trust, known: rel.known };
      rel.like = 30; rel.trust = 50; rel.known = 60;
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var S = G.talk; S.mood = 5;
      G.energy = 95;
      HX.talk.say("chat", "soft");
      var lastTxt = (S.log[S.log.length - 1] || {}).t || "";
      var anyTxt = S.log.map(function (x) { return x.t || ""; }).join("|");
      var out = { mood: S.mood, wrap: S.wrap, watch: anyTxt.indexOf("他看了看表") >= 0, lastTxt: lastTxt };
      HX.talk.end();
      rel.like = sv.like; rel.trust = sv.trust; rel.known = sv.known;
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-6 情绪低落会收场：脸色跌到低谷后他看表收话（wrap 置位、日志留句）",
    !F.err && F.wrap === true && F.watch === true && F.mood <= 12, F);

  // E-7 旧档兼容：无 mhist 的谈话状态读入自动补齐，仍可继续说
  const Gg = await page.eval(`(function(){
    try {
      var n = G.world.npcs.filter(function(x){ return x && x.alive !== false && x.id !== PC_ID && !x.close; })[0];
      var rel = getRel(n.id); rel.like = 30; rel.trust = 50; rel.known = 60;
      G.energy = 95; G.screen = "visit";
      HX.talk.start(G, n.id, { via: "visit" });
      var S = G.talk;
      delete S.mhist;
      G.energy = 95;
      var r = HX.talk.say("life", "soft");
      var out = { ok: r.ok, arr: Array.isArray(S.mhist), len: S.mhist && S.mhist.length, tail: S.mhist && S.mhist[S.mhist.length - 1], mood: S.mood };
      HX.talk.end();
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("E-7 旧档谈话状态无 mhist 自动补齐（数组、含本轮脸色、仍可继续说话）",
    !Gg.err && Gg.ok && Gg.arr && Gg.len >= 2 && Gg.tail === Math.round(Gg.mood), Gg);

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
