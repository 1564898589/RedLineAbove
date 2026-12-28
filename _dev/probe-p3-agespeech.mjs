// probe-p3-agespeech.mjs —— 0.93.166 第二阶段 P3：闲话按岁数分档（少壮/当打/年长），不同年纪的人说自己的话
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
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.talk && HX.talk._ageBandOf");

  // AS-1 导出与分档边界
  const A = await page.eval(`(function(){
    try {
      var f = HX.talk._ageBandOf;
      return { fn: typeof f,
        b25: f({ age: 25 }), b31: f({ age: 31 }), b32: f({ age: 32 }), b40: f({ age: 40 }),
        b54: f({ age: 54 }), b55: f({ age: 55 }), b70: f({ age: 70 }), bNone: f({}), bStr: f({ age: "60" }) };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("AS-1 导出 _ageBandOf，分档边界：≤31 少壮 / 32–54 当打 / ≥55 年长，缺省按 40 岁",
    !A.err && A.fn === "function" && A.b25 === "young" && A.b31 === "young" && A.b32 === "mid"
      && A.b40 === "mid" && A.b54 === "mid" && A.b55 === "elder" && A.b70 === "elder"
      && A.bNone === "mid" && A.bStr === "elder", A);

  // AS-2 语料表齐全、池内无重复、两档不串
  const B = await page.eval(`(function(){
    try {
      var P = HX.talk._AGE_POOLS, TK = ["past", "life", "family", "work", "daily", "chat"];
      var out = { youngN: 0, elderN: 0, dup: [], thin: [], cross: [], miss: [] };
      var seenY = {}, seenE = {};
      ["young", "elder"].forEach(function (band) {
        var tab = P[band] || {};
        TK.forEach(function (k) {
          var arr = tab[k];
          if (!arr || arr.length < 3) { out.thin.push(band + "." + k); return; }
          out[band + "N"] += arr.length;
          arr.forEach(function (s) {
            if (seenY[s] || seenE[s]) out.dup.push(s);
            if (band === "young") seenY[s] = 1; else seenE[s] = 1;
          });
        });
      });
      TK.forEach(function (k) {
        if (!P.young[k]) out.miss.push("young." + k);
        if (!P.elder[k]) out.miss.push("elder." + k);
      });
      Object.keys(seenY).forEach(function (s) { if (seenE[s]) out.cross.push(s); });
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("AS-2 两档各 6 个话题、每话题 ≥3 句、池内无重复、少壮与年长不重句",
    !B.err && B.miss.length === 0 && B.thin.length === 0 && B.dup.length === 0 && B.cross.length === 0
      && B.youngN >= 18 && B.elderN >= 18, B);

  // AS-3 名册样本：少壮与年长各至少 2 人
  const C = await page.eval(`(function(){
    try {
      var all = (G.world.npcs || []).filter(function (x) { return x && x.alive !== false && x.id !== (typeof PC_ID !== "undefined" ? PC_ID : "__pc"); });
      var young = all.filter(function (x) { return +x.age <= 31; });
      var elder = all.filter(function (x) { return +x.age >= 55; });
      var mid = all.filter(function (x) { return +x.age > 31 && +x.age < 55; });
      return { all: all.length, y: young.length, e: elder.length, m: mid.length,
        yAges: young.slice(0, 5).map(function (x) { return x.age; }), eAges: elder.slice(0, 5).map(function (x) { return x.age; }) };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("AS-3 名册里少壮（≤31）、当打、年长（≥55）三档都有人",
    !C.err && C.y >= 2 && C.e >= 2 && C.m >= 2, C);

  // 采样：对指定年龄档的 NPC 各谈 6 个话题 × 3 轮，收回答句
  const SAMPLE = await page.eval(`(function(){
    try {
      var TK = ["past", "life", "family", "work", "daily", "chat"];
      var P = HX.talk._AGE_POOLS;
      var all = (G.world.npcs || []).filter(function (x) { return x && x.alive !== false && x.id !== (typeof PC_ID !== "undefined" ? PC_ID : "__pc"); });
      function pickBand(pred, n) { return all.filter(pred).slice(0, n); }
      var groups = {
        young: pickBand(function (x) { return +x.age <= 31; }, 3),
        elder: pickBand(function (x) { return +x.age >= 55; }, 3),
        mid: pickBand(function (x) { return +x.age > 31 && +x.age < 55; }, 3)
      };
      var out = { young: [], elder: [], mid: [], ids: {}, bad: [] };
      ["young", "elder", "mid"].forEach(function (g) {
        groups[g].forEach(function (n) {
          var rel = getRel(n.id), sv = { like: rel.like, trust: rel.trust, known: rel.known };
          rel.like = 30; rel.trust = 50; rel.known = 55;
          G.energy = 95; G.screen = "visit";
          var st = HX.talk.start(G, n.id, { via: "visit" });
          if (!st || !st.ok) { out.bad.push(g + ":" + n.id + ":start"); return; }
          G.talk.mood = 70;
          TK.forEach(function (k) {
            for (var r = 0; r < 3; r++) {
              G.energy = 95; G.talk.mood = 70;
              var rr = HX.talk.say(k, "soft");
              if (!rr || !rr.ok) { out.bad.push(g + ":" + n.id + ":" + k + ":" + (rr && rr.err)); continue; }
              var ln = String(rr.line || "");
              out[g].push({ k: k, t: ln, age: +n.age, id: n.id });
              if (/undefined|NaN|\\[object/.test(ln)) out.bad.push("badTxt:" + ln.slice(0, 30));
            }
          });
          try { HX.talk.end(); } catch (e) {}
          rel.like = sv.like; rel.trust = sv.trust; rel.known = sv.known;
        });
      });
      // 命中统计
      function hitAny(line, band) {
        var tab = P[band], hit = "";
        TK.forEach(function (k) {
          (tab[k] || []).forEach(function (s) { if (!hit && line.indexOf(s) >= 0) hit = s; });
        });
        return hit;
      }
      function stat(list) {
        var yHits = {}, eHits = {}, yCross = [], eCross = [], poolMiss = [], uniq = {};
        list.forEach(function (x) {
          uniq[x.t] = 1;
          var hy = hitAny(x.t, "young"), he = hitAny(x.t, "elder");
          if (hy) yHits[hy] = 1;
          if (he) eHits[he] = 1;
          if (x.k === "past" || x.k === "life" || x.k === "family" || x.k === "work" || x.k === "daily" || x.k === "chat") {
            if (!hy && !he) poolMiss.push(x.t);
          }
        });
        return { n: list.length, uniq: Object.keys(uniq).length,
          yHit: Object.keys(yHits).length, eHit: Object.keys(eHits).length,
          yHits: Object.keys(yHits), eHits: Object.keys(eHits), poolMiss: poolMiss.slice(0, 4), poolMissN: poolMiss.length };
      }
      var stY = stat(out.young), stE = stat(out.elder), stM = stat(out.mid);
      // 旧「资历句」不得出现在少壮口中
      var OLD = ["我是从乡里一步步上来的", "年轻时在乡政府住过三年", "科员一干八年", "换过三个地方", "我就在这儿干了半辈子", "从村里会计做起", "起家那会儿摆过地摊", "从车间干起来的", "这些年走过来，也就这么回事", "苦都吃过，不提了"];
      var oldInYoung = out.young.filter(function (x) { return OLD.some(function (o) { return x.t.indexOf(o) >= 0; }); }).map(function (x) { return x.t.slice(0, 30); });
      return { stY: stY, stE: stE, stM: stM, oldInYoung: oldInYoung, bad: out.bad.slice(0, 5),
        sampleY: out.young.slice(0, 6).map(function (x) { return x.age + "|" + x.t.slice(0, 34); }),
        sampleE: out.elder.slice(0, 6).map(function (x) { return x.age + "|" + x.t.slice(0, 34); }),
        sampleM: out.mid.slice(0, 3).map(function (x) { return x.age + "|" + x.t.slice(0, 34); }) };
    } catch (e) { return { err: String(e), stack: String(e && e.stack || "").slice(0, 200) }; }
  })()`);
  ok("AS-4 少壮 NPC 答话命中少壮语料（≥8 句不同、覆盖 6 个话题）",
    !SAMPLE.err && SAMPLE.bad.length === 0 && SAMPLE.stY.n >= 36 && SAMPLE.stY.yHit >= 8 && SAMPLE.stY.eHit === 0, SAMPLE.err ? SAMPLE : SAMPLE.stY);
  ok("AS-5 年长 NPC 答话命中年长语料（≥8 句不同、覆盖 6 个话题）",
    !SAMPLE.err && SAMPLE.stE.n >= 36 && SAMPLE.stE.eHit >= 8 && SAMPLE.stE.yHit === 0, SAMPLE.err ? SAMPLE : SAMPLE.stE);
  ok("AS-6 当打之年仍走原五路语域池，不沾少壮/年长两套语料",
    !SAMPLE.err && SAMPLE.stM.n >= 36 && SAMPLE.stM.yHit === 0 && SAMPLE.stM.eHit === 0, SAMPLE.err ? SAMPLE : SAMPLE.stM);
  ok("AS-7 少壮口中不再出现「我是从乡里一步步上来的」这类资历句，全部答话无 undefined/NaN",
    !SAMPLE.err && SAMPLE.bad.length === 0 && SAMPLE.oldInYoung.length === 0, SAMPLE.err ? SAMPLE : { oldInYoung: SAMPLE.oldInYoung, bad: SAMPLE.bad, sampleY: SAMPLE.sampleY, sampleE: SAMPLE.sampleE });

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
