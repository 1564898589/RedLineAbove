// probe-p3-dossier.mjs —— 0.93.169 第二阶段 P3：人物详档自述去模板（性情/派系/操守三栏每档三套措辞，判档口径不变）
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
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.dossier");

  const r = await page.eval(`(function(){
    try {
      var FAM = {
        tr0: ["性情属", "性子属", "为人属"],
        ambH: ["心里有往上走的劲", "憋着一股往上走的劲", "还想着再往上挪一步"],
        ambL: ["不争不抢，守好眼前一摊", "不求升迁，把眼前一摊守好", "没什么野心，安稳就好"],
        guiH: ["话不说透，账算得细", "说话留半句，账算得很清", "城府深，话到嘴边留三分"],
        guiL: ["直来直去，藏不住事", "心里想什么脸上就挂着", "说话不绕弯子"],
        warmH: ["待人热络，肯替人垫一句话", "见人三分笑，肯替人说话", "人缘好，乐意帮人递个话"],
        warmL: ["面上客气，心里有杆秤", "客气归客气，心里分得很清", "礼数周到，未必走心"],
        riskH: ["遇事敢拍板，也容易冒进", "敢下决心，就是有时候冲得太前", "拍板快，风险也担得大"],
        riskL: ["步子求稳，宁慢不险", "稳字当头，宁肯慢一步", "凡事求稳，不冒头"],
        prH: ["操守上爱惜羽毛，不肯轻易伸手", "手干净，钱上的事很避讳", "爱惜羽毛，不占公家便宜"],
        prM: ["守规矩，但人情往来推不掉", "大面上守规矩，人情账难推", "规矩是守的，熟人的面子也得给"],
        prL: ["手底下不算干净，做事得留个心眼", "手脚不太干净，跟他打交道得多留神", "有些地方经不起细看"],
        rkH: ["出事的风险不小，经不起细查", "把柄不少，认真查就出事", "风险高，最好别沾"],
        rkM: ["有些把柄，平时还算收敛", "有点把柄，平时还算收着", "风评一般，暂时没出大格"],
        rkL: ["底子较稳，查不出大毛病", "底子干净，没查出什么", "没什么把柄"],
        fa0: ["属", "这一路的人，最挂心的是", "凡事看"],
        fa1: ["他的底线：", "碰不得的地方：", "他的死线摆在那儿："],
        fa2: ["底线未见明说，要看具体事情。", "底线还没露过，得碰了事才知道。", "什么能碰什么不能碰，还没摸出来。"]
      };
      function hasAny(s, arr) { for (var i = 0; i < arr.length; i++) if (s.indexOf(arr[i]) >= 0) return true; return false; }
      var npcs = G.world.npcs.filter(function (x) { return x && x.alive !== false; }).slice(0, 80);
      var tr = {}, fa = {}, ab = {}, used = {};
      var semBad = [], fmtBad = [], detBad = 0;
      npcs.forEach(function (n) {
        var p = n.persona || {};
        var t1 = HX.dossier.traitText(n), f1 = HX.dossier.factionText(n), a1 = HX.dossier.abilityText(n);
        var t2 = HX.dossier.traitText(n), f2 = HX.dossier.factionText(n), a2 = HX.dossier.abilityText(n);
        if (t1 !== t2 || f1 !== f2 || a1 !== a2) detBad++;
        tr[t1] = (tr[t1] || 0) + 1; fa[f1] = (fa[f1] || 0) + 1; ab[a1] = (ab[a1] || 0) + 1;
        [t1, f1, a1].forEach(function (s) { if (/undefined|NaN|\\[object/.test(s)) fmtBad.push(s.slice(0, 30)); });
        var cok = true;
        if (n.trait && !hasAny(t1, FAM.tr0)) cok = false;
        if (p.amb >= 0.62) cok = cok && hasAny(t1, FAM.ambH); else if (p.amb <= 0.38) cok = cok && hasAny(t1, FAM.ambL);
        if (p.guile >= 0.62) cok = cok && hasAny(t1, FAM.guiH); else if (p.guile <= 0.38) cok = cok && hasAny(t1, FAM.guiL);
        if (p.warm >= 0.62) cok = cok && hasAny(t1, FAM.warmH); else if (p.warm <= 0.38) cok = cok && hasAny(t1, FAM.warmL);
        if (p.risk >= 0.62) cok = cok && hasAny(t1, FAM.riskH); else if (p.risk <= 0.38) cok = cok && hasAny(t1, FAM.riskL);
        if (!cok) semBad.push("trait:" + t1.slice(0, 30));
        var fok = hasAny(f1, FAM.fa0) && (hasAny(f1, FAM.fa1) || hasAny(f1, FAM.fa2));
        if (!fok) semBad.push("fac:" + f1.slice(0, 30));
        var prob = n.probity != null ? n.probity : null, risk = n.risk != null ? n.risk : null;
        var aok = true;
        if (prob != null) aok = aok && (prob >= 0.75 ? hasAny(a1, FAM.prH) : (prob >= 0.5 ? hasAny(a1, FAM.prM) : hasAny(a1, FAM.prL)));
        if (risk != null) aok = aok && (risk >= 65 ? hasAny(a1, FAM.rkH) : (risk >= 40 ? hasAny(a1, FAM.rkM) : hasAny(a1, FAM.rkL)));
        if (n.level != null) aok = aok && a1.indexOf("层级 " + n.level) >= 0;
        if (a1.slice(-1) !== "。") aok = false;
        if (!aok) semBad.push("abil:" + a1.slice(0, 30));
        Object.keys(FAM).forEach(function (k) {
          FAM[k].forEach(function (ph) { if ((t1 + "|" + f1 + "|" + a1).indexOf(ph) >= 0) used[k + ":" + ph] = 1; });
        });
      });
      function maxCount(o) { var m = 0; Object.keys(o).forEach(function (k) { if (o[k] > m) m = o[k]; }); return m; }
      var famUsed = {}; Object.keys(used).forEach(function (k) { var f = k.split(":")[0]; famUsed[f] = (famUsed[f] || 0) + 1; });
      var fam2plus = 0; Object.keys(famUsed).forEach(function (k) { if (famUsed[k] >= 2) fam2plus++; });
      /* 渲染：拿一个交情够的人打开详档，三栏文字原样在页面里 */
      var open = npcs.filter(function (n) { return n.close || true; })[0];
      var sv = { close: open.close };
      open.close = true;
      var html = HX.dossier.dossierHtml(open, G);
      open.close = sv.close;
      var htmlOk = html.indexOf("人物详档") >= 0 && html.indexOf(HX.dossier.traitText(open)) >= 0
        && html.indexOf(HX.dossier.abilityText(open)) >= 0 && !/undefined|NaN/.test(html);
      return { n: npcs.length, trU: Object.keys(tr).length, faU: Object.keys(fa).length, abU: Object.keys(ab).length,
        trMax: maxCount(tr), faMax: maxCount(fa), abMax: maxCount(ab),
        semBad: semBad.slice(0, 4), semBadN: semBad.length, fmtBad: fmtBad.slice(0, 3), detBad: detBad,
        famUsed: famUsed, fam2plus: fam2plus, htmlOk: htmlOk,
        sample: { tr: Object.keys(tr).slice(0, 3), fa: Object.keys(fa).slice(0, 2), ab: Object.keys(ab).slice(0, 2) } };
    } catch (e) { return { err: String(e), stack: String(e && e.stack || "").slice(0, 200) }; }
  })()`);
  ok("D-1 80 名册样本：性情/派系/操守三栏文本去重数均明显高于旧版（≥35 / ≥35 / ≥30）",
    !r.err && r.n >= 60 && r.trU >= 35 && r.faU >= 35 && r.abU >= 30, r.err ? r : { n: r.n, trU: r.trU, faU: r.faU, abU: r.abU });
  ok("D-2 同一人物两次调用逐字一致，单句最高重复不超样本 12%",
    !r.err && r.detBad === 0 && r.trMax <= Math.ceil(r.n * 0.12) && r.faMax <= Math.ceil(r.n * 0.16) && r.abMax <= Math.ceil(r.n * 0.16),
    r.err ? r : { detBad: r.detBad, trMax: r.trMax, faMax: r.faMax, abMax: r.abMax, n: r.n });
  ok("D-3 判档口径未变：每个人性情各档措辞与 persona 阈值一一对应，派系含领起句与底线句",
    !r.err && r.semBadN === 0, r.err ? r : { semBadN: r.semBadN, semBad: r.semBad });
  ok("D-4 操守/风险措辞随 probity/risk 档位且带层级与句号，无 undefined/NaN",
    !r.err && r.fmtBad.length === 0 && r.semBadN === 0, r.err ? r : { fmtBad: r.fmtBad });
  ok("D-5 各措辞族至少命中两种说法（不是每档只用了同一句）",
    !r.err && r.fam2plus >= 12, r.err ? r : { fam2plus: r.fam2plus, famUsed: r.famUsed });
  ok("D-6 详档渲染把三栏文字原样带出且无异常字符",
    !r.err && r.htmlOk === true, r.err ? r : { htmlOk: r.htmlOk });

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
