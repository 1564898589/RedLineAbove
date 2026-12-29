// probe-p1-originband.mjs —— 开局入职途径层级标签与选点深度：市级不再显示/落成乡镇
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start-wiz2')");
  await page.eval("new Promise(r=>setTimeout(r,300))");

  const r = await page.eval(`(function(){
    try {
      var out = {};
      var hk = (typeof _homePick !== "undefined" && _homePick) ? _homePick : "P06";
      /* 1) 全部已开放起步牌的副标题层级 */
      var cards = {};
      ORIGIN_NODES.filter(function(x){ return !isLockedOrigin(x); }).forEach(function(n){
        var h = ogCardHtml(n);
        var m = h.match(/class="og-sub">([^<]*)</);
        cards[n.key] = { band: n.band, sub: m ? m[1] : "" };
      });
      out.cards = cards;
      out.cityCard = ogCardHtml(originNode("city"));
      /* 2) 市级起点：详情账、选点深度、提示与列 */
      pickOrigin("city");
      _homeDrillLv = 1;
      out.city = {
        depth: drillDepth(),
        tipHome: (homePickMapHtml(hk).match(/class="pd-tip">([^<]*)</) || [])[1] || "",
        tipDrill: (placeDrillHtml(hk).match(/class="pd-tip">([^<]*)</) || [])[1] || "",
        cols: homePlaceColsHtml(hk),
        detail: originDetailHtml(originNode("city"), hk),
        psBand: placeStart(hk, placeSelFor(hk), "city")
      };
      /* 3) 县级 / 乡镇 不受影响 */
      pickOrigin("township");
      _homeDrillLv = 1;
      var dTown = drillDepth(), tipTown = (homePickMapHtml(hk).match(/class="pd-tip">([^<]*)</) || [])[1] || "";
      var townCard = (ogCardHtml(originNode("township")).match(/class="og-sub">([^<]*)</) || [])[1] || "";
      var countyKey = (ORIGIN_NODES.filter(function(x){ return !isLockedOrigin(x) && x.band === "county"; })[0] || {}).key || "";
      pickOrigin(countyKey);
      _homeDrillLv = 1;
      var dCounty = drillDepth(), tipCounty = (homePickMapHtml(hk).match(/class="pd-tip">([^<]*)</) || [])[1] || "";
      _homeDrillLv = 0;
      var countyCard = (ogCardHtml(originNode(countyKey)).match(/class="og-sub">([^<]*)</) || [])[1] || "";
      out.others = { dTown: dTown, tipTown: tipTown, townCard: townCard, countyKey: countyKey, dCounty: dCounty, tipCounty: tipCounty, countyCard: countyCard };
      return out;
    } catch (e) { return { err: String(e), st: String(e && e.stack || "").slice(0, 300) }; }
  })()`);

  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/5"); return; }
  const cs = r.cards || {};
  const subOk = Object.keys(cs).every((k) => {
    const b = cs[k].band, s = cs[k].sub;
    if (b === "city") return s.indexOf("市级") === 0 && s.indexOf("乡镇") < 0;
    if (b === "county") return s.indexOf("县级") === 0;
    return s.indexOf("乡镇") === 0;
  });
  ok("OB-1 全部已开放起步牌副标题层级正确：市级→市级、县级→县级、乡镇→乡镇", subOk && Object.keys(cs).length === 11, cs);

  ok("OB-2 市直笔杆卡片副标题为「市级 · N 岁起步」，不含「乡镇」",
    r.cityCard.indexOf("市级 · ") >= 0 && r.cityCard.indexOf("乡镇") < 0 && r.cityCard.indexOf("og-sub") >= 0, (r.cityCard.match(/class="og-sub">[^<]*/) || [""])[0]);

  const c = r.city || {};
  ok("OB-3 市级起点选点深度 1：提示为市级起点，列只到地市，无县区/乡镇街道列",
    c.depth === 1 && /市级起点/.test(c.tipHome || "") && /市级起点/.test(c.tipDrill || "") &&
    /地市/.test(c.cols || "") && !/县区/.test(c.cols || "") && !/乡镇街道/.test(c.cols || "") &&
    !/县级起点|乡级起点/.test((c.tipHome || "") + (c.tipDrill || "")),
    { depth: c.depth, tipHome: c.tipHome, tipDrill: c.tipDrill, cols: (c.cols || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 120) });

  ok("OB-4 市级起点详情账显示本市人均/报到去处（市直机关），不再出现乡级/乡对全市",
    /本市人均/.test(c.detail || "") && /报到去处/.test(c.detail || "") && /市直机关/.test(c.detail || "") &&
    !/乡级/.test(c.detail || "") && !/乡对全市/.test(c.detail || "") && /这块地的家底/.test(c.detail || ""),
    { hasCityPer: /本市人均/.test(c.detail || ""), hasPost: /报到去处/.test(c.detail || ""), hasTown: /乡级|乡对全市/.test(c.detail || "") });

  const o = r.others || {};
  ok("OB-5 县级（深度2/县级起点/县级牌）与乡镇（深度3/乡级起点/乡镇牌）口径不变",
    o.dTown === 3 && /乡级起点/.test(o.tipTown || "") && /^乡镇/.test(o.townCard || "") &&
    o.dCounty === 2 && /县级起点/.test(o.tipCounty || "") && /^县级/.test(o.countyCard || ""),
    o);

  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return r;
}
