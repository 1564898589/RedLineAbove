// probe-p3-memhook.mjs —— 0.93.160 第二阶段 P3：人物寒暄的回忆钩子不再把事件摘要冒充玩家原话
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
  await page.waitFor("G && G.world && G.world.npcs.length && window.HX && HX.talk && HX.talk._memHook");

  // MH-1 导出
  const A = await page.eval(`(function(){ return { fn: typeof HX.talk._memHook }; })()`);
  ok("MH-1 HX.talk 导出 _memHook 可直测", A.fn === "function", A);

  // MH-2 过滤与格式：w 门槛、纯寒暄摘要跳过、第三人称跳过、括号/姓名前缀剥离、无引号无「你说」无 undefined/小数
  const B = await page.eval(`(function(){
    try {
      var f = HX.talk._memHook;
      var lowW = f({ name: "张三", mem: [{ w: 30, text: "受过你的提携，欠你一份前程。" }] }, "s1");
      var pureTalk = f({ name: "张三", mem: [{ w: 90, text: "谈了一次（寒暄）" }] }, "s1");
      var third = f({ name: "张三", mem: [{ w: 90, text: "改投了稳定派，旧圈子的人不大理他了。" }] }, "s1");
      var otherHit = 0;
      for (var q = 0; q < 60; q++) {
        var ro = f({ name: "张三", mem: [{ w: 90, text: "其他事情，回头再说。" }] }, "o" + q);
        if (ro) otherHit++;
      }
      var stripped = [], stripBad = [];
      for (var i = 0; i < 60; i++) {
        var r = f({ name: "张三", mem: [{ w: 90, text: "张三：你登门拜访（省城）" }] }, "seed" + i);
        if (!r) continue;
        stripped.push(r);
        if (r.indexOf("张三：") >= 0 || r.indexOf("（") >= 0 || r.indexOf("省城") >= 0 || r.indexOf("你登门拜访") < 0) stripBad.push(r);
      }
      var badForm = [];
      for (var j = 0; j < 60; j++) {
        var r2 = f({ name: "李四", mem: [{ w: 90, text: "受过你的提携，欠你一份前程。" }] }, "s" + j);
        if (!r2) continue;
        if (/[「」]|你说|（|）|undefined|NaN|[0-9]\\.[0-9]/.test(r2)) badForm.push(r2);
        if (/[。，、；]{2,}/.test(r2)) badForm.push(r2);
      }
      return { lowW: lowW, pureTalk: pureTalk, third: third, otherHit: otherHit,
        nStrip: stripped.length, stripBad: stripBad, badForm: badForm };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("MH-2 低分量/纯寒暄摘要/第三人称不触发，括号与姓名前缀剥离，句式无引号无「你说」无异常字符",
    !B.err && B.lowW === "" && B.pureTalk === "" && B.third === "" && B.otherHit > 0
      && B.nStrip > 10 && B.stripBad.length === 0 && B.badForm.length === 0, B);

  // MH-3 确定性 + 四套回望句式轮换
  const C = await page.eval(`(function(){
    try {
      var f = HX.talk._memHook;
      var n = { name: "王五", mem: [{ w: 90, text: "你托人压材料，风声反而传了出去。" }] };
      var a = f(n, "det-1"), b = f(n, "det-1");
      var diff = 0, pairs = 0;
      for (var d = 0; d < 120; d++) {
        var x1 = f(n, "d" + d), x2 = f(n, "d" + d);
        if (x1 !== x2) diff++;
        if (x1) pairs++;
      }
      var tpl = { up: 0, before: 0, thing: 0, think: 0 }, nz = 0, other = 0, sample = [];
      for (var i = 0; i < 500; i++) {
        var r = f(n, "k" + i);
        if (!r) continue;
        nz++;
        if (r.indexOf("上回") === 0) tpl.up++;
        else if (r.indexOf("先前") === 0) tpl.before++;
        else if (r.indexOf("有件事我一直记着——") === 0) tpl.thing++;
        else if (r.indexOf("有时候还会想起，") === 0) tpl.think++;
        else other++;
        if (sample.length < 4) sample.push(r);
      }
      return { same: a === b, diff: diff, pairs: pairs, nz: nz, tpl: tpl, other: other, sample: sample };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("MH-3 同种子逐字一致，四套回望句式各命中（约 26% 触发）",
    !C.err && C.same && C.diff === 0 && C.pairs > 15 && C.other === 0 && C.nz > 80 && C.nz < 180
      && C.tpl.up >= 15 && C.tpl.before >= 15 && C.tpl.thing >= 15 && C.tpl.think >= 15, C);

  // MH-4 真实对话链路：注入旧事记忆后连谈 60 轮，句中出现回望句且不出现「上回你说」
  const D = await page.eval(`(async function(){
    try {
      var n = G.world.npcs.filter(function(x){ return x.alive !== false; })[0];
      n.mem = [{ text: "受过你的提携，欠你一份前程。", cls: "good", w: 90, y: G.year, m: G.month }];
      var rel = getRel(n.id); rel.like = 55; rel.trust = 50; rel.known = 60;
      G.screen = "visit";
      var st = HX.talk.start(G, n.id, { via: "visit" });
      var lines = [], hits = [], bogus = [];
      for (var i = 0; i < 60; i++) {
        G.energy = 120;
        var r = HX.talk.say("life", "soft");
        if (!r || !r.ok) continue;
        var ln = String(r.line || "");
        lines.push(ln);
        if (/上回你说|你说「/.test(ln)) bogus.push(ln);
        if (/受过你的提携，欠你一份前程/.test(ln)) hits.push(ln);
      }
      return { stOk: !!(st && st.ok), screen: G.screen, nLines: lines.length, nHits: hits.length,
        bogus: bogus, hits: hits.slice(0, 4), uniq: Array.from(new Set(lines)).length,
        badChars: lines.filter(function(x){ return /undefined|NaN|\\[object/.test(x); }).slice(0, 3) };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("MH-4 真实寒暄链路命中旧事回望句，绝不再出现「上回你说」引语，无 undefined/NaN",
    !D.err && D.stOk && D.nLines >= 20 && D.nHits >= 3 && D.bogus.length === 0
      && D.badChars.length === 0 && D.uniq >= 8, D);

  // MH-5 1.0.0 官方公告：首发公告含人口/文本/存档三类内容，playerVersion 为 1.0.0 且不泄露内部编号
  const E = await page.eval(`(function(){
    try {
      var A = (window.HX && HX.announce) ? HX.announce : null;
      var latest = A ? A.latest() : null;
      var txt = JSON.stringify((typeof HX_ANNOUNCEMENTS !== "undefined" ? HX_ANNOUNCEMENTS : []).filter(function(x){return x && x.published === true;}));
      var pv = (typeof playerVersion === "function" ? playerVersion() : "");
      var pn = (typeof playerNotes === "function" ? playerNotes() : []);
      var hasPop = txt.indexOf("人口") >= 0;
      var hasTalk = txt.indexOf("句式轮换") >= 0;
      var hasFix = txt.indexOf("存档") >= 0;
      return { pv: pv, rnLen: latest ? 1 : 0, ver: latest ? latest.version : "", hasPop: hasPop, hasTalk: hasTalk, hasFix: hasFix,
        leak: /0\\.93\\./.test(txt), pnOk: pn.length >= 1 && pn[0].v === "1.0.0" };
    } catch (e) { return { err: String(e) }; }
  })()`);
  ok("MH-5 1.0.0 官方公告含人口/文本/存档三类内容，playerVersion 为 1.0.0 且不泄露内部编号",
    !E.err && E.pv === "1.0.0" && E.rnLen >= 1 && E.ver === "1.0.0" && E.hasPop && E.hasTalk && E.hasFix && !E.leak && E.pnOk, E);

  console.log("SUMMARY " + pass + "/" + (pass + bad));
  if (bad > 0) process.exitCode = 1;
}
