// probe-p1-cityentry.mjs —— 1.0.4：市级机关入职途径开放（资格/落位/分口/榜单/存档/界面）
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  const r = await page.eval(`(function(){
    try {
      var out = {};
      var node = originNode("city"), mech = originMech("city");
      out.node = !!(node && !isLockedOrigin(node) && node.band === "city");
      out.mech = !!(mech && mech.place === "city");
      out.secs = (typeof secList === "function" ? secList(node) : []).map(function(s){return s.k;});
      out.gateLow = bgRouteBlock("city", {edu:"dazhuan", major:"human"}) || "";
      out.gateOk = bgRouteBlock("city", {edu:"bachelor", major:"human"}) || "";
      out.unlocked = ORIGIN_NODES.filter(function(x){return !isLockedOrigin(x);}).length;
      out.note = (typeof originPickHtml === "function") ? originPickHtml("P06").indexOf("市级机关已开放") >= 0 : false;
      /* 三间分口逐间开局 */
      out.secRuns = [];
      ["c_zfb","c_zzb","c_fgw"].forEach(function(sk, i){
        startGame("city", 980100 + i, "P06", null, null, sk);
        var place = rolePlace(0), peers = (G.npc && G.npc.peers || []).filter(function(p){return p && p.role;}).length;
        _originPick = "city"; _secPick = sk;
        var shown = originPlace(node, {town: WORLD.town, county: WORLD.county, city: WORLD.city});
        out.secRuns.push({ sk: sk, ok: G.origin === "city" && G.sec === sk, place: place, same: place === shown,
          bad: place.indexOf("{") >= 0 || place.indexOf("undefined") >= 0 || !place,
          peers: peers, boss: !!(G.npc && G.npc.boss && G.npc.boss.role), board: boardKey(), city: WORLD.city });
      });
      /* 推 12 个月 + 存读档往返 */
      startGame("city", 980200, "P06", null, null, "c_zfb");
      G.queue = [];
      var W = HX.worldClock.ensure(G);
      Object.keys(W.watch || {}).forEach(function(k){ W.watch[k] = false; });
      for (var i = 0; i < 12; i++) { G.queue = []; var st = HX.worldClock.step(G, "month", { allowEnded: true }); G.queue = []; if (!st || !st.ok || !st.advancedMo) break; }
      out.after = { y: G.year, origin: G.origin, sec: G.sec, board: boardKey(), role0: rolePlace(0) };
      var txt = ""; try { txt = grabSaveText(G) || ""; } catch (eS) {}
      out.saveOk = txt.indexOf('"origin":"city"') >= 0 && txt.indexOf("c_zfb") >= 0;
      /* 界面：入职途径页渲染串里的卡片数与市级牌 */
      var oh = originPickHtml("P06");
      out.ui = { cards: (oh.match(/class="og-card/g) || []).length, hasCity: oh.indexOf("市直笔杆") >= 0 || oh.indexOf("市级机关") >= 0, hasLive: oh.indexOf("市级") >= 0 };
      return out;
    } catch (e) { return { err: String(e) }; }
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/7"); return; }
  ok("CE-1 市级机关节点与机制已开放（band=city，非锁定）", r.node && r.mech, { node: r.node, mech: r.mech });
  ok("CE-2 市级三间分口齐全（市府办/组织部/发改委）", Array.isArray(r.secs) && r.secs.length === 3, r.secs);
  ok("CE-3 资格门槛：大专被挡、本科放行", /本科/.test(r.gateLow) && r.gateOk === "", { low: r.gateLow, ok: r.gateOk });
  ok("CE-4 三间分口开局：单位名正确、同屋≥3人、有派活领导、榜单落市级", r.secRuns.length === 3 && r.secRuns.every((x) => x.ok && x.same && !x.bad && x.peers >= 3 && x.boss && x.board === "city"), r.secRuns);
  ok("CE-5 起步牌总数 11（原 10 + 市级）且说明已改", r.unlocked === 11 && r.note === true, { unlocked: r.unlocked, note: r.note });
  ok("CE-6 推 12 个月后仍是市级起点与市级榜，存档写入含 city", r.after && r.after.origin === "city" && r.after.sec === "c_zfb" && r.after.board === "city" && r.saveOk, r.after);
  ok("CE-7 入职途径界面列出 11 张牌且含市级机关牌", r.ui && r.ui.cards === 11 && r.ui.hasCity, r.ui);
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return r;
}
